import { createClient } from "npm:@supabase/supabase-js@2";
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const equal=(a:string,b:string)=>{if(a.length!==b.length)return false;let v=0;for(let i=0;i<a.length;i++)v|=a.charCodeAt(i)^b.charCodeAt(i);return v===0};
const hex=(b:ArrayBuffer)=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
async function verify(raw:string,header:string,secret:string){const parts=header.split(",").map(x=>x.trim()),ts=parts.find(x=>x.startsWith("t="))?.slice(2),signatures=parts.filter(x=>x.startsWith("v1=")).map(x=>x.slice(3));if(!ts||!signatures.length||Math.abs(Date.now()/1000-Number(ts))>300)return false;const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const digest=hex(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(ts+"."+raw)));return signatures.some(s=>equal(s,digest))}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 try{
  const secret=Deno.env.get("STRIPE_WEBHOOK_SECRET")||"",sig=req.headers.get("stripe-signature")||"",raw=await req.text();if(!secret||!await verify(raw,sig,secret))return reply({error:"Invalid webhook signature"},400);
  const event=JSON.parse(raw),supported=["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.async_payment_failed","checkout.session.expired"];if(!supported.includes(event.type))return reply({received:true,ignored:true});
  const url=Deno.env.get("SUPABASE_URL")||"",key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SUPABASE_SECRET_KEY")||"";if(!url||!key)throw new Error("Supabase server credentials missing");
  const db=createClient(url,key,{db:{schema:"bookly_pro"},auth:{persistSession:false,autoRefreshToken:false}});
  const session=event.data.object,meta=session.metadata||{},paymentId=meta.payment_id,appointmentId=meta.appointment_id;if(!paymentId||!appointmentId)return reply({received:true,ignored:true});
  const {data:p,error:pe}=await db.from("payments").select("id,appointment_id,business_id,status,amount_cents,currency").eq("id",paymentId).eq("appointment_id",appointmentId).maybeSingle();if(pe||!p)return reply({received:true,ignored:true});
  if(event.type==="checkout.session.completed"||event.type==="checkout.session.async_payment_succeeded"){
    if(session.payment_status!=="paid"&&event.type==="checkout.session.completed")return reply({received:true,awaitingPayment:true});
    if(Number(session.amount_total)!==Number(p.amount_cents)||String(session.currency).toLowerCase()!==String(p.currency).toLowerCase())return reply({error:"Payment amount mismatch"},400);
  }
  const {data:already,error:alreadyError}=await db.from("stripe_webhook_events").select("id").eq("id",event.id).maybeSingle();if(alreadyError)throw alreadyError;if(already)return reply({received:true,duplicate:true});
  if(event.type==="checkout.session.completed"||event.type==="checkout.session.async_payment_succeeded"){
    await db.from("payments").update({status:"paid",stripe_checkout_session_id:session.id,stripe_payment_intent_id:typeof session.payment_intent==="string"?session.payment_intent:null,paid_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",p.id);
    await db.from("appointments").update({status:"confirmed"}).eq("id",appointmentId).eq("status","pending_payment");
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