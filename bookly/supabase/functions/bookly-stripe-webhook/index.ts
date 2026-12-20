import { createClient } from "npm:@supabase/supabase-js@2";
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const equal=(a:string,b:string)=>{if(a.length!==b.length)return false;let v=0;for(let i=0;i<a.length;i++)v|=a.charCodeAt(i)^b.charCodeAt(i);return v===0};
const hex=(b:ArrayBuffer)=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
const esc=(v:string)=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
const hash=async(v:string)=>{const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("")};
const token=()=>{const b=new Uint8Array(32);crypto.getRandomValues(b);return btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"")};
async function sendEmail(to:string,subject:string,html:string){const api=Deno.env.get("RESEND_API_KEY"),from=Deno.env.get("BOOKLY_EMAIL_FROM");if(!api||!from||!to)return false;const r=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+api,"Content-Type":"application/json"},body:JSON.stringify({from,to:[to],subject,html})});return r.ok}

async function verify(raw:string,header:string,secret:string){const parts=header.split(",").map(x=>x.trim()),ts=parts.find(x=>x.startsWith("t="))?.slice(2),signatures=parts.filter(x=>x.startsWith("v1=")).map(x=>x.slice(3));if(!ts||!signatures.length||Math.abs(Date.now()/1000-Number(ts))>300)return false;const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const digest=hex(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(ts+"."+raw)));return signatures.some(s=>equal(s,digest))}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 try{
  const secret=Deno.env.get("STRIPE_WEBHOOK_SECRET")||"",sig=req.headers.get("stripe-signature")||"",raw=await req.text();if(!secret||!await verify(raw,sig,secret))return reply({error:"Invalid webhook signature"},400);
  const event=JSON.parse(raw),supported=["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.async_payment_failed","checkout.session.expired","charge.refunded"];if(!supported.includes(event.type))return reply({received:true,ignored:true});
  const url=Deno.env.get("SUPABASE_URL")||"",key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SUPABASE_SECRET_KEY")||"";if(!url||!key)throw new Error("Supabase server credentials missing");
  const db=createClient(url,key,{db:{schema:"bookly_pro"},auth:{persistSession:false,autoRefreshToken:false}});
  if(event.type==="charge.refunded"){
    const charge=event.data.object,pi=typeof charge.payment_intent==="string"?charge.payment_intent:null;if(!pi)return reply({received:true,ignored:true});
    const {data:alreadyRefund,error:refundLookupError}=await db.from("stripe_webhook_events").select("id").eq("id",event.id).maybeSingle();if(refundLookupError)throw refundLookupError;if(alreadyRefund)return reply({received:true,duplicate:true});
    let {data:payment,error:paymentLookupError}=await db.from("payments").select("id").eq("stripe_payment_intent_id",pi).maybeSingle();if(paymentLookupError)throw paymentLookupError;
    if(!payment){const stripeKey=Deno.env.get("STRIPE_SECRET_KEY");if(stripeKey){const intentResponse=await fetch("https://api.stripe.com/v1/payment_intents/"+pi,{headers:{Authorization:"Bearer "+stripeKey}});if(intentResponse.ok){const intent=await intentResponse.json(),paymentId=intent.metadata?.payment_id;if(paymentId){const lookup=await db.from("payments").select("id").eq("id",paymentId).maybeSingle();if(lookup.error)throw lookup.error;payment=lookup.data}}}}
    if(!payment)return reply({received:true,ignored:true});
    const refundStatus=Number(charge.amount_refunded)>=Number(charge.amount)?"refunded":"partially_refunded";
    const {error:updateError}=await db.from("payments").update({status:refundStatus,updated_at:new Date().toISOString()}).eq("id",payment.id);if(updateError)throw updateError;
    const {error:eventError}=await db.from("stripe_webhook_events").insert({id:event.id,event_type:event.type});if(eventError?.code==="23505")return reply({received:true,duplicate:true});if(eventError)throw eventError;
    return reply({received:true,refund_status:refundStatus});
  }
  const session=event.data.object,meta=session.metadata||{},paymentId=meta.payment_id,appointmentId=meta.appointment_id;if(!paymentId||!appointmentId)return reply({received:true,ignored:true});
  const {data:p,error:pe}=await db.from("payments").select("id,appointment_id,business_id,status,amount_cents,currency").eq("id",paymentId).eq("appointment_id",appointmentId).maybeSingle();if(pe||!p)return reply({received:true,ignored:true});
  if(event.type==="checkout.session.completed"||event.type==="checkout.session.async_payment_succeeded"){
    if(session.payment_status!=="paid"&&event.type==="checkout.session.completed")return reply({received:true,awaitingPayment:true});
    if(Number(session.amount_total)!==Number(p.amount_cents)||String(session.currency).toLowerCase()!==String(p.currency).toLowerCase())return reply({error:"Payment amount mismatch"},400);
  }
  const {data:already,error:alreadyError}=await db.from("stripe_webhook_events").select("id").eq("id",event.id).maybeSingle();if(alreadyError)throw alreadyError;if(already)return reply({received:true,duplicate:true});
  if(event.type==="checkout.session.completed"||event.type==="checkout.session.async_payment_succeeded"){
    const {error:paymentUpdateError}=await db.from("payments").update({status:"paid",stripe_checkout_session_id:session.id,stripe_payment_intent_id:typeof session.payment_intent==="string"?session.payment_intent:null,paid_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",p.id);if(paymentUpdateError)throw paymentUpdateError;
    const {data:confirmed,error:confirmError}=await db.from("appointments").update({status:"confirmed"}).eq("id",appointmentId).eq("status","pending_payment").select("id,business_id,customer_id,service_id,staff_id,starts_at").maybeSingle();if(confirmError)throw confirmError;
    if(confirmed){
      const [{data:b},{data:c},{data:s}]=await Promise.all([db.from("businesses").select("name,timezone,public_base_url,email").eq("id",confirmed.business_id).single(),db.from("customers").select("full_name,email").eq("id",confirmed.customer_id).single(),db.from("services").select("name").eq("id",confirmed.service_id).single()]);
      if(b&&c){
        const raw=token(),{error:tokenError}=await db.from("customer_manage_tokens").insert({appointment_id:appointmentId,token_hash:await hash(raw),expires_at:new Date(Date.now()+365*86400000).toISOString()});if(tokenError)throw tokenError;
        const base=String(b.public_base_url||Deno.env.get("BOOKLY_PUBLIC_URL")||"").replace(/\/+$/,""),manage=base?base+"/customer.html?token="+encodeURIComponent(raw):"";
        const date=new Intl.DateTimeFormat("en-GB",{timeZone:b.timezone||"Europe/Rome",dateStyle:"long",timeStyle:"short"}).format(new Date(confirmed.starts_at));
        await sendEmail(c.email,"Payment received — appointment confirmed — "+b.name,"<p>Hello "+esc(c.full_name)+", your payment has been received and your appointment for "+esc(s?.name||"appointment")+" on "+esc(date)+" is confirmed.</p>"+(manage?"<p><a href=\""+esc(manage)+"\">View, reschedule or cancel your appointment</a></p>":""));
      }
    }else{
      const {data:current}=await db.from("appointments").select("status,customer_id").eq("id",appointmentId).maybeSingle();
      if(current?.status==="cancelled"){
        const {data:b}=await db.from("businesses").select("name,email").eq("id",p.business_id).single();
        if(b?.email)await sendEmail(b.email,"Action required: payment received for cancelled appointment — "+b.name,"<p>A Stripe payment was received for an appointment that is already cancelled. Review the payment in Stripe and decide whether a refund is due.</p><p>Appointment ID: "+esc(appointmentId)+"</p>");
      }
    }
  }else{
    await db.from("payments").update({status:event.type.endsWith("expired")?"expired":"failed",updated_at:new Date().toISOString()}).eq("id",p.id).eq("status","pending");
    const {data:otherPending,error:pendingError}=await db.from("payments").select("id").eq("appointment_id",appointmentId).eq("status","pending").neq("id",p.id).limit(1);
    if(pendingError)throw pendingError;
    if(!otherPending?.length)await db.from("appointments").update({status:"cancelled"}).eq("id",appointmentId).eq("status","pending_payment");
  }
  const {error:ie}=await db.from("stripe_webhook_events").insert({id:event.id,event_type:event.type});if(ie?.code==="23505")return reply({received:true,duplicate:true});if(ie)throw ie;
  return reply({received:true});
 }catch(e){console.error("stripe webhook error",e);return reply({error:"Webhook processing failed"},500)}
});