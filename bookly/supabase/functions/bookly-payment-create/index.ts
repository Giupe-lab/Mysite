import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const hash=async(v:string)=>{const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("")};
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 try{
  const {token}=await req.json();if(typeof token!=="string"||token.length<32||token.length>200)return reply({error:"Invalid customer link."},400);
  const url=Deno.env.get("SUPABASE_URL")||"",key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SUPABASE_SECRET_KEY")||"",stripe=Deno.env.get("STRIPE_SECRET_KEY")||"";if(!url||!key||!stripe)return reply({error:"Online payments are not configured. Contact the business."},503);
  const db=createClient(url,key,{db:{schema:"bookly_pro"},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:t}=await db.from("customer_manage_tokens").select("appointment_id,expires_at,revoked_at").eq("token_hash",await hash(token)).maybeSingle();if(!t||t.revoked_at||new Date(t.expires_at)<=new Date())return reply({error:"Customer link expired."},404);
  const {data:a}=await db.from("appointments").select("id,business_id,service_id,customer_id,status").eq("id",t.appointment_id).maybeSingle();if(!a||a.status!=="pending_payment")return reply({error:"This appointment does not require payment."},409);
  const [{data:b},{data:s},{data:c}]=await Promise.all([db.from("businesses").select("name,currency,payment_mode,deposit_percent,public_base_url").eq("id",a.business_id).single(),db.from("services").select("name,price").eq("id",a.service_id).single(),db.from("customers").select("full_name,email").eq("id",a.customer_id).single()]);
  if(!b||!s||!c||!["full","deposit"].includes(b.payment_mode))return reply({error:"Payment settings are incomplete."},409);
  const {data:existing}=await db.from("payments").select("id,checkout_url,status,stripe_checkout_session_id").eq("appointment_id",a.id).eq("status","pending").order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(existing?.checkout_url&&existing.stripe_checkout_session_id){const check=await fetch("https://api.stripe.com/v1/checkout/sessions/"+existing.stripe_checkout_session_id,{headers:{Authorization:"Bearer "+stripe}});if(check.ok){const session=await check.json();if(session.status==="open")return reply({checkout_url:existing.checkout_url})}}
  const total=Math.round(Number(s.price)*100),amount=b.payment_mode==="full"?total:Math.max(1,Math.round(total*Number(b.deposit_percent)/100));if(!Number.isSafeInteger(amount)||amount<=0)return reply({error:"Invalid service price."},400);
  const {data:payment,error:pe}=await db.from("payments").insert({business_id:a.business_id,appointment_id:a.id,amount_cents:amount,currency:String(b.currency||"EUR").toLowerCase(),payment_type:b.payment_mode,status:"pending"}).select("id").single();if(pe)throw pe;
  const base=String(b.public_base_url||Deno.env.get("BOOKLY_PUBLIC_URL")||"").replace(/\/+$/,"");if(!base)throw new Error("BOOKLY_PUBLIC_URL is not configured");
  const success=base+"/customer.html?token="+encodeURIComponent(token)+"&payment=success",cancel=base+"/customer.html?token="+encodeURIComponent(token)+"&payment=cancelled";
  const form=new URLSearchParams();form.set("mode","payment");form.set("customer_email",c.email);form.set("success_url",success);form.set("cancel_url",cancel);form.set("expires_at",String(Math.floor(Date.now()/1000)+7200));
  form.set("line_items[0][quantity]","1");form.set("line_items[0][price_data][currency]",String(b.currency||"EUR").toLowerCase());form.set("line_items[0][price_data][unit_amount]",String(amount));form.set("line_items[0][price_data][product_data][name]",s.name+(b.payment_mode==="deposit"?" — deposit":""));form.set("metadata[payment_id]",payment.id);form.set("metadata[appointment_id]",a.id);form.set("metadata[business_id]",a.business_id);
  const response=await fetch("https://api.stripe.com/v1/checkout/sessions",{method:"POST",headers:{Authorization:"Bearer "+stripe,"Content-Type":"application/x-www-form-urlencoded","Idempotency-Key":"bookly-"+payment.id},body:form});const session=await response.json();
  if(!response.ok||!session.url){await db.from("payments").update({status:"failed",updated_at:new Date().toISOString()}).eq("id",payment.id);await db.from("appointments").update({status:"cancelled"}).eq("id",a.id).eq("status","pending_payment");return reply({error:"Unable to start secure checkout. Please try again or contact the business."},502)}
  const {error:ue}=await db.from("payments").update({stripe_checkout_session_id:session.id,checkout_url:session.url,updated_at:new Date().toISOString()}).eq("id",payment.id);if(ue)throw ue;
  return reply({checkout_url:session.url});
 }catch(e){console.error("payment create error",e);return reply({error:"Unable to start payment. Please contact the business."},500)}
});