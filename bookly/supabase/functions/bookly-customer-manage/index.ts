import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"GET, POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const esc=(v:string)=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
const hash=async(v:string)=>{const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("")};
const email=async(to:string,subject:string,html:string)=>{const k=Deno.env.get("RESEND_API_KEY"),from=Deno.env.get("BOOKLY_EMAIL_FROM");if(!k||!from||!to)return false;const r=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+k,"Content-Type":"application/json"},body:JSON.stringify({from,to:[to],subject,html})});return r.ok};
function makeAdmin(){const url=Deno.env.get("SUPABASE_URL")||"",key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SUPABASE_SECRET_KEY")||"";if(!url||!key)throw new Error("Server configuration missing");return createClient(url,key,{db:{schema:"bookly_pro"},auth:{persistSession:false,autoRefreshToken:false}})}
async function getSlotContext(db:any,business:any,staffId:string,start:Date,duration:number,excludeId?:string){
 const end=new Date(start.getTime()+duration*60000),tz=business.timezone||"Europe/Rome";
 const p=new Intl.DateTimeFormat("en-US",{timeZone:tz,weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(start),g=(k:string)=>p.find(x=>x.type===k)?.value||"";
 const weekday=({Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6} as Record<string,number>)[g("weekday")],localStart=g("hour")+":"+g("minute");
 const ep=new Intl.DateTimeFormat("en-US",{timeZone:tz,hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(end),endTime=(ep.find(x=>x.type==="hour")?.value||"00")+":"+(ep.find(x=>x.type==="minute")?.value||"00");
 const {data:hours,error:he}=await db.from("working_hours").select("staff_id,opens_at,closes_at,active").eq("business_id",business.id).eq("weekday",weekday).or("staff_id.is.null,staff_id.eq."+staffId);if(he)throw he;
 const own=(hours||[]).filter((h:any)=>h.staff_id===staffId),valid=own.length?own.filter((h:any)=>h.active):(hours||[]).filter((h:any)=>h.staff_id===null&&h.active);
 if(!valid.some((h:any)=>localStart>=String(h.opens_at).slice(0,5)&&endTime<=String(h.closes_at).slice(0,5)))return {error:"The selected time is outside working hours."};
 const {data:blocked,error:be}=await db.from("blocked_times").select("id").eq("business_id",business.id).lt("starts_at",end.toISOString()).gt("ends_at",start.toISOString()).or("staff_id.is.null,staff_id.eq."+staffId).limit(1);if(be)throw be;if(blocked?.length)return {error:"The selected time is blocked."};
 let q=db.from("appointments").select("id").eq("business_id",business.id).eq("staff_id",staffId).neq("status","cancelled").lt("starts_at",end.toISOString()).gt("ends_at",start.toISOString()).limit(1);if(excludeId)q=q.neq("id",excludeId);const {data:conflicts,error:ce}=await q;if(ce)throw ce;if(conflicts?.length)return {error:"The selected time is no longer available."};
 return {end};
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(!["GET","POST"].includes(req.method))return reply({error:"Method not allowed"},405);
 try{
  const db=makeAdmin(),u=new URL(req.url),body=req.method==="POST"?await req.json():{},token=String(req.method==="GET"?u.searchParams.get("token")||"":body.token||"");
  if(token.length<32||token.length>200)return reply({error:"This customer link is invalid."},400);
  const {data:tokenRow,error:te}=await db.from("customer_manage_tokens").select("id,appointment_id,expires_at,revoked_at").eq("token_hash",await hash(token)).maybeSingle();
  if(te||!tokenRow||tokenRow.revoked_at||new Date(tokenRow.expires_at)<=new Date())return reply({error:"This customer link has expired or is no longer valid."},404);
  const {data:a,error:ae}=await db.from("appointments").select("id,business_id,service_id,staff_id,customer_id,starts_at,ends_at,status,customer_note").eq("id",tokenRow.appointment_id).maybeSingle();if(ae||!a)return reply({error:"Appointment not found."},404);
  const [{data:b},{data:c},{data:s},{data:st},{data:pay}]=await Promise.all([
   db.from("businesses").select("name,slug,timezone,currency,payment_mode,deposit_percent,customer_cancellation_notice_hours").eq("id",a.business_id).single(),
   db.from("customers").select("full_name,email,phone").eq("id",a.customer_id).single(),
   db.from("services").select("name,duration_minutes,price").eq("id",a.service_id).single(),
   db.from("staff").select("display_name").eq("id",a.staff_id).single(),
   db.from("payments").select("status,amount_cents,currency,payment_type").eq("appointment_id",a.id).order("created_at",{ascending:false}).limit(1).maybeSingle()
  ]);
  if(!b||!c||!s)return reply({error:"Appointment details are unavailable."},404);
  if(req.method==="GET")return reply({appointment:{id:a.id,status:a.status,starts_at:a.starts_at,ends_at:a.ends_at,customer_note:a.customer_note,service_id:a.service_id,staff_id:a.staff_id},business:{name:b.name,slug:b.slug,timezone:b.timezone,currency:b.currency,payment_mode:b.payment_mode,deposit_percent:b.deposit_percent,cancellation_notice_hours:b.customer_cancellation_notice_hours},customer:{name:c.full_name,email:c.email},service:s,staff:st,payment:pay||null});
  const action=String(body.action||"");if(!["cancel","reschedule"].includes(action))return reply({error:"Unsupported action."},400);
  if(!["confirmed","pending_payment"].includes(a.status))return reply({error:"This appointment can no longer be changed."},409);
  const hours=Number(b.customer_cancellation_notice_hours??24),deadline=new Date(new Date(a.starts_at).getTime()-hours*3600000);
  if(new Date()>=deadline)return reply({error:"The online change deadline has passed. Please contact the business."},409);
  if(action==="cancel"){
   const {data:cancelled,error}=await db.from("appointments").update({status:"cancelled"}).eq("id",a.id).eq("status",a.status).select("id").maybeSingle();if(error)throw error;if(!cancelled)return reply({error:"This appointment has already changed. Refresh the page."},409);
   const {data:pending}=await db.from("payments").select("stripe_checkout_session_id").eq("appointment_id",a.id).eq("status","pending");
   const stripe=Deno.env.get("STRIPE_SECRET_KEY");if(stripe)for(const p of pending||[])if(p.stripe_checkout_session_id)try{await fetch("https://api.stripe.com/v1/checkout/sessions/"+p.stripe_checkout_session_id+"/expire",{method:"POST",headers:{Authorization:"Bearer "+stripe}})}catch(_){}
   await db.from("payments").update({status:"expired",updated_at:new Date().toISOString()}).eq("appointment_id",a.id).eq("status","pending");
   const date=new Intl.DateTimeFormat("en-GB",{timeZone:b.timezone||"Europe/Rome",dateStyle:"long",timeStyle:"short"}).format(new Date(a.starts_at));
   await email(c.email,"Appointment cancelled — "+b.name,"<p>Hello "+esc(c.full_name)+", your appointment for "+esc(s.name)+" on "+esc(date)+" has been cancelled.</p><p>If you already paid, please contact the business about the refund. BOOKLY PRO does not automatically refund payments.</p>");
   return reply({ok:true,message:"Your appointment has been cancelled. If you already paid, contact the business about any refund."});
  }
  const starts=String(body.starts_at||""),start=new Date(starts);if(!starts||!Number.isFinite(start.getTime())||start<=new Date()||start>new Date(Date.now()+180*86400000))return reply({error:"Choose a valid future date within 180 days."},400);
  const slot=await getSlotContext(db,b,a.staff_id,start,Number(s.duration_minutes),a.id);if(slot.error)return reply({error:slot.error},409);if(!slot.end)return reply({error:"Unable to validate the selected time."},500);const newEnd=slot.end;
  const {data:updated,error}=await db.from("appointments").update({starts_at:start.toISOString(),ends_at:newEnd.toISOString()}).eq("id",a.id).eq("status",a.status).select("id").maybeSingle();if(error){if(error.code==="23P01")return reply({error:"That time has just been taken. Choose another slot."},409);throw error}if(!updated)return reply({error:"This appointment has already changed. Refresh the page."},409)
  const date=new Intl.DateTimeFormat("en-GB",{timeZone:b.timezone||"Europe/Rome",dateStyle:"long",timeStyle:"short"}).format(start);
  await email(c.email,"Appointment rescheduled — "+b.name,"<p>Hello "+esc(c.full_name)+", your appointment for "+esc(s.name)+" has been moved to "+esc(date)+".</p>");
  return reply({ok:true,message:"Your appointment has been rescheduled.",appointment:{starts_at:start.toISOString(),ends_at:newEnd.toISOString()}});
 }catch(e){console.error("customer manage error",e);return reply({error:"Unable to manage this appointment right now."},500)}
});