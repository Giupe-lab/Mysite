import { serviceDb, encryptRefreshToken, decryptRefreshToken } from "../_shared/google-calendar.ts";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const hash=async(v:string)=>{const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("")};
const randomState=()=>{const b=crypto.getRandomValues(new Uint8Array(32));return btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"")};
const callbackUrl=()=>((Deno.env.get("SUPABASE_URL")||"").replace(/\/$/,"")+"/functions/v1/bookly-google-calendar");
const adminUrl=()=>((Deno.env.get("BOOKLY_PUBLIC_URL")||"https://giupe-lab.github.io/Mysite/bookly").replace(/\/$/,"")+"/admin.html");
async function userFromRequest(req:Request,db:ReturnType<typeof serviceDb>){const h=req.headers.get("Authorization")||"";if(!h.startsWith("Bearer "))return null;const {data,error}=await db.auth.getUser(h.slice(7));return error?null:data.user}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 const db=serviceDb(),url=new URL(req.url);
 if(req.method==="GET"&&(url.searchParams.has("code")||url.searchParams.has("error"))){
  const state=url.searchParams.get("state")||"",code=url.searchParams.get("code")||"";
  const finish=(status:string)=>Response.redirect(adminUrl()+"?google_calendar="+encodeURIComponent(status),302);
  if(url.searchParams.get("error"))return finish("denied");
  if(!state||!code)return finish("invalid");
  const {data:stateRow,error:stateError}=await db.from("google_oauth_states").select("*").eq("state_hash",await hash(state)).gt("expires_at",new Date().toISOString()).maybeSingle();
  if(stateError||!stateRow)return finish("invalid");
  await db.from("google_oauth_states").delete().eq("state_hash",await hash(state));
  try{
   const body=new URLSearchParams({code,client_id:Deno.env.get("GOOGLE_CLIENT_ID")||"",client_secret:Deno.env.get("GOOGLE_CLIENT_SECRET")||"",redirect_uri:callbackUrl(),grant_type:"authorization_code"});
   const response=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body});
   const tokens=await response.json();
   if(!response.ok||!tokens.refresh_token)throw new Error(tokens.error_description||tokens.error||"Google did not return an offline refresh token. Revoke BOOKLY access in Google Account and reconnect.");
   const encrypted=await encryptRefreshToken(tokens.refresh_token);
   const {error:saveError}=await db.from("google_calendar_connections").upsert({business_id:stateRow.business_id,owner_user_id:stateRow.owner_user_id,calendar_id:"primary",calendar_name:"Primary calendar",refresh_token_ciphertext:encrypted.ciphertext,refresh_token_iv:encrypted.iv,status:"connected",sync_inbound:true,sync_outbound:true,last_error:null,updated_at:new Date().toISOString()},{onConflict:"business_id"});
   if(saveError)throw saveError;
   const {data:upcoming,error:upcomingError}=await db.from("appointments").select("id,business_id").eq("business_id",stateRow.business_id).eq("status","confirmed").gt("ends_at",new Date().toISOString()).limit(250);
   if(upcomingError)throw upcomingError;
   if(upcoming?.length){const jobs=upcoming.map((a:any)=>({business_id:a.business_id,appointment_id:a.id,operation:"upsert"}));const {error:queueError}=await db.from("google_calendar_sync_queue").upsert(jobs,{onConflict:"appointment_id"});if(queueError)throw queueError;}
   return finish("connected");
  }catch(e){console.error("Google OAuth callback failed",e);return finish("error")}
 }
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 try{
  const user=await userFromRequest(req,db);if(!user)return reply({error:"Authentication required"},401);
  const body=await req.json(),action=String(body.action||"");
  const {data:business,error:businessError}=await db.from("businesses").select("id").eq("owner_user_id",user.id).maybeSingle();
  if(businessError||!business)return reply({error:"Business workspace not found"},404);
  if(action==="start"){
   const clientId=Deno.env.get("GOOGLE_CLIENT_ID")||"",clientSecret=Deno.env.get("GOOGLE_CLIENT_SECRET")||"";
   if(!clientId||!clientSecret||!Deno.env.get("GOOGLE_TOKEN_ENCRYPTION_KEY"))return reply({error:"Google Calendar is not configured by the installer. Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_TOKEN_ENCRYPTION_KEY to Supabase Edge Function Secrets."},503);
   const state=randomState(),stateHash=await hash(state);
   const {error}=await db.from("google_oauth_states").insert({state_hash:stateHash,business_id:business.id,owner_user_id:user.id,expires_at:new Date(Date.now()+10*60*1000).toISOString()});
   if(error)throw error;
   const params=new URLSearchParams({client_id:clientId,redirect_uri:callbackUrl(),response_type:"code",scope:"https://www.googleapis.com/auth/calendar.events.owned https://www.googleapis.com/auth/calendar.freebusy",access_type:"offline",prompt:"consent",include_granted_scopes:"true",state});
   return reply({authorization_url:"https://accounts.google.com/o/oauth2/v2/auth?"+params.toString()});
  }
  if(action==="status"){
   const {data:connection,error}=await db.from("google_calendar_connections").select("calendar_name,calendar_id,status,sync_inbound,sync_outbound,last_synced_at,last_error").eq("business_id",business.id).maybeSingle();
   if(error)throw error;
   return reply({connected:!!connection,connection});
  }
  if(action==="disconnect"){
   const {data:connection,error:lookupError}=await db.from("google_calendar_connections").select("refresh_token_ciphertext,refresh_token_iv").eq("business_id",business.id).eq("owner_user_id",user.id).maybeSingle();
   if(lookupError)throw lookupError;
   if(connection){
    try{const refresh=await decryptRefreshToken(connection.refresh_token_ciphertext,connection.refresh_token_iv);await fetch("https://oauth2.googleapis.com/revoke",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({token:refresh})});}catch(revokeError){console.warn("Google token revocation could not be confirmed; local connection will still be removed",revokeError)}
   }
   const {error}=await db.from("google_calendar_connections").delete().eq("business_id",business.id).eq("owner_user_id",user.id);
   if(error)throw error;
   return reply({ok:true});
  }
  return reply({error:"Unknown action"},400);
 }catch(e){console.error("Google Calendar endpoint error",e);return reply({error:e instanceof Error?e.message:"Google Calendar request failed"},500)}
});
