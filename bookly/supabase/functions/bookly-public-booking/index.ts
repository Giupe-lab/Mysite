import { getGoogleAccessToken, googleFreeBusy } from "../_shared/google-calendar.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
async function sendEmail(to: string, subject: string, html: string) {
  const apiKey = Deno.env.get("RESEND_API_KEY"), from = Deno.env.get("BOOKLY_EMAIL_FROM");
  if (!apiKey || !from || !to) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ from, to: [to], subject, html, ...(Deno.env.get("BOOKLY_EMAIL_REPLY_TO") ? { reply_to: Deno.env.get("BOOKLY_EMAIL_REPLY_TO") } : {}) }) });
    if (!response.ok) { console.error("Email provider rejected message", response.status, await response.text()); return false; }
    return true;
  } catch (error) {
    console.error("Email provider request failed; booking remains saved", error);
    return false;
  }
}
async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function makeCustomerToken(){const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);return btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"")}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json();
    if (body.website) return reply({ ok: true, message: "Request received" });
    const { slug, service_id, staff_id, starts_at, full_name, email, phone, customer_note } = body;
    if (![slug, service_id, staff_id, starts_at, full_name, email].every((v) => typeof v === "string" && v.trim())) return reply({ error: "Please complete all required fields." }, 400);
    if (slug.length > 100 || full_name.length > 120 || email.length > 254 || (phone && phone.length > 40) || (customer_note && customer_note.length > 1000)) return reply({ error: "One or more fields are too long." }, 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply({ error: "Enter a valid email address." }, 400);
    const start = new Date(starts_at);
    if (!Number.isFinite(start.getTime()) || start <= new Date() || start > new Date(Date.now() + 180 * 86400000)) return reply({ error: "Choose a valid date within the next 180 days." }, 400);

    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY") ?? "";
    if (!url || !key) return reply({ error: "Booking service is not configured." }, 500);
    const admin = createClient(url, key, { db: { schema: "bookly_pro" }, auth: { persistSession: false, autoRefreshToken: false } });

    const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
    const ipHash = await sha256(ip);
    const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { count, error: rateError } = await admin.from("public_booking_attempts").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since);
    if (rateError) throw rateError;
    if ((count ?? 0) >= 8) return reply({ error: "Too many booking attempts. Please wait a few minutes and try again." }, 429);
    const { error: logError } = await admin.from("public_booking_attempts").insert({ ip_hash: ipHash });
    if (logError) throw logError;

    const { data: business, error: businessError } = await admin.from("businesses").select("id,timezone,name,email,payment_mode,deposit_percent,currency,public_base_url").eq("slug", slug).maybeSingle();
    if (businessError || !business) return reply({ error: "Business not found." }, 404);
    const { data: service, error: serviceError } = await admin.from("services").select("id,name,duration_minutes,price,active").eq("id", service_id).eq("business_id", business.id).eq("active", true).maybeSingle();
    if (serviceError || !service) return reply({ error: "Selected service is unavailable." }, 400);
    const { data: staff, error: staffError } = await admin.from("staff").select("id,display_name,active").eq("id", staff_id).eq("business_id", business.id).eq("active", true).maybeSingle();
    if (staffError || !staff) return reply({ error: "Selected team member is unavailable." }, 400);

    const end = new Date(start.getTime() + service.duration_minutes * 60000);
    const tz = business.timezone || "Europe/Rome";
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(start);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
    const weekday = ({ Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 } as Record<string, number>)[get("weekday")];
    const localStart = get("hour") + ":" + get("minute");
    const endParts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(end);
    const endTime = (endParts.find((p) => p.type === "hour")?.value ?? "00") + ":" + (endParts.find((p) => p.type === "minute")?.value ?? "00");
    const { data: hours, error: hoursError } = await admin.from("working_hours").select("staff_id,opens_at,closes_at,active").eq("business_id", business.id).eq("weekday", weekday).or(`staff_id.is.null,staff_id.eq.${staff_id}`);
    if (hoursError) throw hoursError;
    const staffOverrides = (hours ?? []).filter((h) => h.staff_id === staff_id);
    const validHours = staffOverrides.length ? staffOverrides.filter((h) => h.active) : (hours ?? []).filter((h) => h.staff_id === null && h.active);
    if (!validHours.some((h) => localStart >= String(h.opens_at).slice(0,5) && endTime <= String(h.closes_at).slice(0,5))) return reply({ error: "This time is outside the team's working hours." }, 409);

    const { data: blocked, error: blockedError } = await admin.from("blocked_times").select("id").eq("business_id", business.id).lt("starts_at", end.toISOString()).gt("ends_at", start.toISOString()).or(`staff_id.is.null,staff_id.eq.${staff_id}`).limit(1);
    if (blockedError) throw blockedError;
    if (blocked?.length) return reply({ error: "This time is not available." }, 409);
    const { data: conflicts, error: conflictError } = await admin.from("appointments").select("id").eq("business_id", business.id).eq("staff_id", staff_id).neq("status", "cancelled").lt("starts_at", end.toISOString()).gt("ends_at", start.toISOString()).limit(1);
    if (conflictError) throw conflictError;
    if (conflicts?.length) return reply({ error: "This time has just been booked. Please choose another slot." }, 409);
    const {data:googleConnection,error:googleConnectionError}=await admin.from("google_calendar_connections").select("calendar_id,sync_inbound,status").eq("business_id",business.id).maybeSingle();
    if(googleConnectionError)throw googleConnectionError;
    if(googleConnection?.sync_inbound&&googleConnection.status==="connected"){
      const googleAuth=await getGoogleAccessToken(admin,business.id);
      if(googleAuth){
        const busy=await googleFreeBusy(googleAuth.accessToken,googleConnection.calendar_id||"primary",start.toISOString(),end.toISOString(),tz);
        if(busy.some((slot:{starts_at:string;ends_at:string})=>new Date(slot.starts_at)<end&&new Date(slot.ends_at)>start))return reply({error:"This time is already occupied in the connected Google Calendar. Please choose another slot."},409);
      }
    }

    const paymentMode = business.payment_mode || "none";
    const paymentBase = String(business.public_base_url || Deno.env.get("BOOKLY_PUBLIC_URL") || "").replace(/\/+$/, "");
    if (paymentMode !== "none" && (!Deno.env.get("STRIPE_SECRET_KEY") || Number(service.price) <= 0 || !paymentBase)) return reply({ error: "Online payment is not fully configured. The business must set its Stripe secret and public website base URL before accepting paid bookings." }, 503);
    const normalizedEmail = email.trim().toLowerCase();
    const { data: existingCustomer, error: customerLookupError } = await admin.from("customers").select("id").eq("business_id", business.id).eq("email", normalizedEmail).order("created_at", { ascending: true }).limit(1).maybeSingle();
    if (customerLookupError) throw customerLookupError;
    let customerId = existingCustomer?.id;
    let createdCustomer = false;
    if (customerId) {
      const { error: customerUpdateError } = await admin.from("customers").update({ full_name: full_name.trim(), phone: phone?.trim() || null }).eq("id", customerId).eq("business_id", business.id);
      if (customerUpdateError) throw customerUpdateError;
    } else {
      const { data: customer, error: customerError } = await admin.from("customers").insert({ business_id: business.id, full_name: full_name.trim(), email: normalizedEmail, phone: phone?.trim() || null }).select("id").single();
      if (customerError) throw customerError;
      customerId = customer.id;
      createdCustomer = true;
    }
    const { data: appointment, error: appointmentError } = await admin.from("appointments").insert({ business_id: business.id, service_id, staff_id, customer_id: customerId, starts_at: start.toISOString(), ends_at: end.toISOString(), status: paymentMode === "none" ? "confirmed" : "pending_payment", customer_note: customer_note?.trim() || null }).select("id,starts_at,ends_at,status").single();
    if (appointmentError) {
      if (createdCustomer) await admin.from("customers").delete().eq("id", customerId).eq("business_id", business.id);
      if (appointmentError.code === "23P01") return reply({ error: "This time has just been booked. Please choose another slot." }, 409);
      throw appointmentError;
    }
    let rawToken = makeCustomerToken();
    const { error: tokenError } = await admin.from("customer_manage_tokens").insert({ appointment_id: appointment.id, token_hash: await sha256(rawToken), expires_at: new Date(Date.now() + 365 * 86400000).toISOString() });
    if (tokenError) { console.error("Appointment saved but customer portal token could not be created", tokenError); rawToken = ""; }
    const base = String(business.public_base_url || Deno.env.get("BOOKLY_PUBLIC_URL") || "").replace(/\/+$/, "");
    const manageUrl = base && rawToken ? base + "/customer.html?token=" + encodeURIComponent(rawToken) : "";
    const dateLabel = new Intl.DateTimeFormat("en-GB", { timeZone: tz, dateStyle: "long", timeStyle: "short" }).format(start);
    const safeBusiness = esc(business.name), safeCustomer = esc(full_name.trim()), safeService = esc(service.name), safeStaff = esc(staff.display_name), safeDate = esc(dateLabel);
    const paymentRequired = paymentMode !== "none";
    const customerSubject = paymentRequired ? "Complete your booking — " + business.name : "Appointment confirmed — " + business.name;
    const customerHtml = paymentRequired
      ? "<div style=\"font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#182230\"><h2>Your appointment is reserved</h2><p>Hello " + safeCustomer + ",</p><p>Your selected time with <b>" + safeBusiness + "</b> is temporarily reserved. Complete the secure payment to confirm it.</p><p><b>Service:</b> " + safeService + "<br><b>Team member:</b> " + safeStaff + "<br><b>Date and time:</b> " + safeDate + "</p>" + (manageUrl ? "<p><a href=\"" + esc(manageUrl) + "\">View your booking and payment status</a></p>" : "") + "</div>"
      : "<div style=\"font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#182230\"><h2>Your appointment is confirmed</h2><p>Hello " + safeCustomer + ",</p><p>Your appointment with <b>" + safeBusiness + "</b> is confirmed.</p><p><b>Service:</b> " + safeService + "<br><b>Team member:</b> " + safeStaff + "<br><b>Date and time:</b> " + safeDate + "</p>" + (manageUrl ? "<p><a href=\"" + esc(manageUrl) + "\">View, reschedule or cancel your appointment</a></p>" : "") + "</div>";
    const customerEmailSent = await sendEmail(email.trim().toLowerCase(), customerSubject, customerHtml);
    const businessEmailSent = business.email ? await sendEmail(business.email, (paymentRequired ? "Payment pending for new booking — " : "New appointment confirmed — ") + business.name,
      "<div style=\"font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#182230\"><h2>" + (paymentRequired ? "New booking awaiting payment" : "New appointment confirmed") + "</h2><p><b>Customer:</b> " + safeCustomer + "<br><b>Email:</b> " + esc(email) + "<br><b>Phone:</b> " + esc(phone || "Not provided") + "<br><b>Service:</b> " + safeService + "<br><b>Team member:</b> " + safeStaff + "<br><b>Date and time:</b> " + safeDate + "<br><b>Notes:</b> " + esc(customer_note || "None") + "</p></div>") : false;
    return reply({ ok: true, appointment, business: business.name, service: service.name, staff: staff.display_name, payment_required: paymentRequired, payment_mode: paymentMode, customer_token: rawToken || null, customer_manage_url: manageUrl, notifications: { customer: customerEmailSent, business: businessEmailSent } });
  } catch (error) {
    console.error("public-booking error", error);
    return reply({ error: "Unable to complete the booking right now. Please try again." }, 500);
  }
});