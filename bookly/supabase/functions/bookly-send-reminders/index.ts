import { createClient } from "npm:@supabase/supabase-js@2";
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
const esc=(v:string)=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
const hash=async(v:string)=>{const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("")};
const token=()=>{const b=new Uint8Array(32);crypto.getRandomValues(b);return btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")};
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 try{
  const url=Deno.env.get("SUPABASE_URL")||"",key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SUPABASE_SECRET_KEY")||"",db=createClient(url,key,{db:{schema:"bookly_pro"},auth:{persistSession:false,autoRefreshToken:false}});
  const bearer=(req.headers.get("Authorization")||"").replace(/^Bearer\\s+/i,"");
  const {data:authorized,error:authError}=await db.rpc("verify_cron_secret",{p_token:bearer});
  if(authError||authorized!==true)return reply({error:"Unauthorized"},401);
  const now=new Date().toISOString(),stale=new Date(Date.now()-10*60000).toISOString();
  const {data:due,error}=await db.from("notification_outbox").select("id,business_id,appointment_id,notification_type,attempts,status").lte("scheduled_at",now).or("status.eq.pending,and(status.eq.sending,claimed_at.lt."+stale+")").order("scheduled_at").limit(50);if(error)throw error;
  let sent=0,failed=0;
  for(const n of due||[]){
   const {data:claim}=await db.from("notification_outbox").update({status:"sending",attempts:n.attempts+1,claimed_at:new Date().toISOString()}).eq("id",n.id).eq("status",n.status).select("id").maybeSingle();if(!claim)continue;
   try{
    const [{data:a},{data:b}]=await Promise.all([db.from("appointments").select("id,customer_id,service_id,staff_id,starts_at,status").eq("id",n.appointment_id).single(),db.from("businesses").select("name,timezone,public_base_url").eq("id",n.business_id).single()]);
    if(!a||!b||a.status!=="confirmed"){await db.from("notification_outbox").update({status:"cancelled",claimed_at:null}).eq("id",n.id);continue}
    const [{data:c},{data:s},{data:st}]=await Promise.all([db.from("customers").select("full_name,email").eq("id",a.customer_id).single(),db.from("services").select("name").eq("id",a.service_id).single(),db.from("staff").select("display_name").eq("id",a.staff_id).single()]);
    if(!c?.email)throw new Error("Customer email missing");
    const raw=token(),{error:te}=await db.from("customer_manage_tokens").insert({appointment_id:a.id,token_hash:await hash(raw),expires_at:new Date(Date.now()+365*86400000).toISOString()});if(te)throw te;
    const base=String(b.public_base_url||Deno.env.get("BOOKLY_PUBLIC_URL")||"").replace(/\/+$/,"");const manage=base?base+"/customer.html?token="+encodeURIComponent(raw):"";
    const date=new Intl.DateTimeFormat("en-GB",{timeZone:b.timezone||"Europe/Rome",dateStyle:"long",timeStyle:"short"}).format(new Date(a.starts_at));
    const subject=(n.notification_type==="reminder_24h"?"Reminder: your appointment is tomorrow — ":"Reminder: your appointment is coming up — ")+b.name;
    const html="<div style=\"font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#182230\"><h2>"+(n.notification_type==="reminder_24h"?"Your appointment is tomorrow":"Your appointment is coming up")+"</h2><p>Hello "+esc(c.full_name)+",</p><p>This is a reminder for your appointment with <b>"+esc(b.name)+"</b>.</p><p><b>Service:</b> "+esc(s?.name||"Appointment")+"<br><b>Team member:</b> "+esc(st?.display_name||"Team")+"<br><b>Date and time:</b> "+esc(date)+"</p>"+(manage?"<p><a href=\""+esc(manage)+"\">View, reschedule or cancel your appointment</a></p>":"")+"</div>";
    const api=Deno.env.get("RESEND_API_KEY"),from=Deno.env.get("BOOKLY_EMAIL_FROM");if(!api||!from)throw new Error("Email provider not configured");
    const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+api,"Content-Type":"application/json"},body:JSON.stringify({from,to:[c.email],subject,html})});if(!response.ok)throw new Error("Email provider returned "+response.status);
    await db.from("notification_outbox").update({status:"sent",sent_at:new Date().toISOString(),claimed_at:null,last_error:null}).eq("id",n.id);sent++;
   }catch(e){const attempts=n.attempts+1;await db.from("notification_outbox").update({status:attempts>=5?"failed":"pending",scheduled_at:new Date(Date.now()+10*60000).toISOString(),claimed_at:null,last_error:String(e).slice(0,500)}).eq("id",n.id);failed++;console.error("reminder failed",n.id,e)}
  }
  return reply({processed:(due||[]).length,sent,failed});
 }catch(e){console.error("reminder worker error",e);return reply({error:"Reminder worker failed"},500)}
});