import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: cors });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "METHOD_NOT_ALLOWED" }, 405);

  try {
    const body = await req.json();
    const businessSlug = String(body.business_slug ?? "").trim().toLowerCase();
    const serviceId = String(body.service_id ?? "");
    const name = String(body.customer_name ?? "").trim();
    const email = String(body.customer_email ?? "").trim().toLowerCase();
    const phone = String(body.customer_phone ?? "").trim();
    const notes = String(body.customer_notes ?? "").trim();
    const date = String(body.date ?? "");
    const time = String(body.time ?? "");

    if (!/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(businessSlug)) return reply({ error: "INVALID_BUSINESS" }, 400);
    if (!/^[0-9a-f-]{36}$/i.test(serviceId)) return reply({ error: "INVALID_SERVICE" }, 400);
    if (name.length < 2 || name.length > 120) return reply({ error: "INVALID_NAME" }, 400);
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply({ error: "INVALID_EMAIL" }, 400);
    if (phone.length > 40 || notes.length > 1000) return reply({ error: "INVALID_INPUT" }, 400);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return reply({ error: "INVALID_DATE_TIME" }, 400);

    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return reply({ error: "SERVER_NOT_CONFIGURED" }, 500);

    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: business, error: businessError } = await admin.from("businesses")
      .select("id,timezone").eq("slug", businessSlug).maybeSingle();
    if (businessError || !business) return reply({ error: "BUSINESS_NOT_FOUND" }, 404);

    // Build an ISO timestamp using the business timezone's UTC offset for the requested local time.
    const localAsUtc = new Date(date + "T" + time + ":00Z");
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: business.timezone, timeZoneName: "shortOffset",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit",
      minute: "2-digit", hourCycle: "h23"
    });
    const parts = Object.fromEntries(fmt.formatToParts(localAsUtc).map(p => [p.type, p.value]));
    const represented = Date.UTC(Number(parts.year), Number(parts.month)-1, Number(parts.day), Number(parts.hour), Number(parts.minute));
    const offsetMinutes = (represented - localAsUtc.getTime()) / 60000;
    const startsAt = new Date(localAsUtc.getTime() - offsetMinutes * 60000).toISOString();

    const { data: bookingId, error } = await admin.rpc("create_public_booking", {
      p_business_id: business.id,
      p_service_id: serviceId,
      p_customer_name: name,
      p_customer_email: email,
      p_customer_phone: phone || null,
      p_starts_at: startsAt,
      p_customer_notes: notes || null
    });
    if (error) {
      const known = ["BUSINESS_NOT_FOUND","SERVICE_NOT_AVAILABLE","BOOKING_IN_PAST","BUSINESS_CLOSED","OUTSIDE_BUSINESS_HOURS","SLOT_UNAVAILABLE"];
      const code = known.find(k => error.message?.includes(k));
      return reply({ error: code ?? "BOOKING_FAILED" }, code === "SLOT_UNAVAILABLE" ? 409 : 400);
    }
    return reply({ success: true, booking_id: bookingId, status: "pending" }, 201);
  } catch (_error) {
    return reply({ error: "INVALID_REQUEST" }, 400);
  }
});
