import { getGoogleAccessToken, googleFreeBusy } from "../_shared/google-calendar.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "GET, OPTIONS" };
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async (req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="GET")return reply({error:"Method not allowed"},405);
 try{
  const slug=new URL(req.url).searchParams.get("business")||"";if(!slug||slug.length>100)return reply({error:"Business is required"},400);
  const url=Deno.env.get("SUPABASE_URL")??"",key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??Deno.env.get("SUPABASE_SECRET_KEY")??"";if(!url||!key)throw new Error("Server configuration missing");
  const db=createClient(url,key,{db:{schema:"bookly_pro"},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:business,error}=await db.from("businesses").select("id,name,slug,timezone,currency,payment_mode,deposit_percent,customer_cancellation_notice_hours").eq("slug",slug).maybeSingle();if(error||!business)return reply({error:"Business not found"},404);
  const now=new Date(),until=new Date(Date.now()+180*86400000).toISOString();
  const [services,staff,hours,appointments,blocked]=await Promise.all([
   db.from("services").select("id,name,description,duration_minutes,price").eq("business_id",business.id).eq("active",true).order("name"),
   db.from("staff").select("id,display_name").eq("business_id",business.id).eq("active",true).order("display_name"),
   db.from("working_hours").select("weekday,staff_id,opens_at,closes_at,active").eq("business_id",business.id).order("weekday"),
   db.from("appointments").select("staff_id,starts_at,ends_at").eq("business_id",business.id).neq("status","cancelled").gt("ends_at",now.toISOString()).lt("starts_at",until),
   db.from("blocked_times").select("staff_id,starts_at,ends_at").eq("business_id",business.id).gt("ends_at",now.toISOString()).lt("starts_at",until)
  ]);
  if(services.error||staff.error||hours.error||appointments.error||blocked.error)throw new Error("Unable to load booking options");
  let google_busy: {starts_at:string;ends_at:string}[] = [];
  const {data:googleConnection,error:googleConnectionError}=await db.from("google_calendar_connections").select("calendar_id,sync_inbound,status").eq("business_id",business.id).maybeSingle();
  if(googleConnectionError)throw googleConnectionError;
  if(googleConnection?.sync_inbound&&googleConnection.status==="connected"){
   const auth=await getGoogleAccessToken(db,business.id);
   if(auth)google_busy=await googleFreeBusy(auth.accessToken,googleConnection.calendar_id||"primary",now.toISOString(),until,business.timezone||"Europe/Rome");
  }
  return reply({business,services:services.data,staff:staff.data,working_hours:hours.data,appointments:appointments.data,blocked_times:blocked.data,google_busy});
 }catch(e){console.error(e);return reply({error:"Unable to load booking page"},500);}
});