import { serviceDb, getGoogleAccessToken } from "../_shared/google-calendar.ts";
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 const db=serviceDb();
 const bearer=(req.headers.get("Authorization")||"").replace(/^Bearer\\s+/i,"");
 const {data:authorized,error:authError}=await db.rpc("verify_cron_secret",{p_token:bearer});
 if(authError||authorized!==true)return reply({error:"Unauthorized"},401);
 let processed=0,failed=0;
 const {data:jobs,error}=await db.from("google_calendar_sync_queue").select("*").lte("next_attempt_at",new Date().toISOString()).order("created_at").limit(30);
 if(error)return reply({error:"Unable to read Google Calendar sync queue"},500);
 for(const job of jobs||[]){
  try{
   const {data:connection}=await db.from("google_calendar_connections").select("calendar_id,sync_outbound,status").eq("business_id",job.business_id).maybeSingle();
   if(!connection||!connection.sync_outbound){await db.from("google_calendar_sync_queue").delete().eq("id",job.id);continue}
   if(connection.status!=="connected")throw new Error("Google Calendar connection needs attention");
   const auth=await getGoogleAccessToken(db,job.business_id);if(!auth)throw new Error("Google Calendar is not connected");
   const calendarId=encodeURIComponent(connection.calendar_id||"primary");
   const {data:appointment,error:appointmentError}=await db.from("appointments").select("id,status,starts_at,ends_at,service_id").eq("id",job.appointment_id).maybeSingle();
   if(appointmentError)throw appointmentError;
   const eventId="bk"+job.appointment_id.replace(/-/g,"").toLowerCase();
   if(job.operation==="delete"||!appointment||appointment.status!=="confirmed"){
    const response=await fetch("https://www.googleapis.com/calendar/v3/calendars/"+calendarId+"/events/"+eventId,{method:"DELETE",headers:{Authorization:"Bearer "+auth.accessToken}});
    if(!response.ok&&response.status!==404&&response.status!==410)throw new Error("Google Calendar delete failed ("+response.status+")");
    if(appointment)await db.from("appointments").update({google_event_id:null,google_calendar_id:null}).eq("id",appointment.id);
   }else{
    const {data:service}=await db.from("services").select("name").eq("id",appointment.service_id).maybeSingle();
    const event={id:eventId,summary:"Appointment · "+(service?.name||"Booking"),description:"BOOKLY PRO appointment. Manage this booking in BOOKLY PRO.",start:{dateTime:appointment.starts_at},end:{dateTime:appointment.ends_at},extendedProperties:{private:{booklyAppointmentId:appointment.id}}};
    const endpoint="https://www.googleapis.com/calendar/v3/calendars/"+calendarId+"/events/"+eventId;
    let response=await fetch(endpoint,{method:"PATCH",headers:{Authorization:"Bearer "+auth.accessToken,"Content-Type":"application/json"},body:JSON.stringify(event)});
    if(response.status===404)response=await fetch("https://www.googleapis.com/calendar/v3/calendars/"+calendarId+"/events",{method:"POST",headers:{Authorization:"Bearer "+auth.accessToken,"Content-Type":"application/json"},body:JSON.stringify(event)});
    if(!response.ok)throw new Error("Google Calendar event sync failed ("+response.status+"): "+(await response.text()).slice(0,300));
    await db.from("appointments").update({google_event_id:eventId,google_calendar_id:connection.calendar_id}).eq("id",appointment.id);
   }
   await db.from("google_calendar_connections").update({last_synced_at:new Date().toISOString(),last_error:null,status:"connected",updated_at:new Date().toISOString()}).eq("business_id",job.business_id);
   await db.from("google_calendar_sync_queue").delete().eq("id",job.id);processed++;
  }catch(e){
   failed++;const attempts=Number(job.attempts||0)+1,delay=Math.min(60,Math.pow(2,attempts))*60000;
   await db.from("google_calendar_sync_queue").update({attempts,next_attempt_at:new Date(Date.now()+delay).toISOString(),last_error:String(e).slice(0,500)}).eq("id",job.id);
   await db.from("google_calendar_connections").update({last_error:String(e).slice(0,500),updated_at:new Date().toISOString()}).eq("business_id",job.business_id);
   console.error("Google Calendar sync job failed",job.id,e);
  }
 }
 return reply({ok:true,processed,failed});
});
