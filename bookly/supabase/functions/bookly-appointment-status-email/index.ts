import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const esc = (s: string) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]!));

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: corsHeaders });
  }
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  try {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return reply({ error: "Authentication required." }, 401);

    const url = Deno.env.get("SUPABASE_URL") || "";
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY") || "";
    if (!url || !key) return reply({ error: "Service is not configured." }, 500);

    const admin = createClient(url, key, {
      db: { schema: "bookly_pro" },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: auth, error: authError } = await admin.auth.getUser(token);
    if (authError || !auth.user) return reply({ error: "Invalid session." }, 401);

    const { appointment_id, status } = await req.json();
    if (typeof appointment_id !== "string" || !["confirmed", "cancelled"].includes(status)) {
      return reply({ error: "Invalid request." }, 400);
    }

    const { data: appointment, error: apptError } = await admin
      .from("appointments")
      .select("id,business_id,customer_id,service_id,staff_id,starts_at,status")
      .eq("id", appointment_id)
      .maybeSingle();
    if (apptError || !appointment) return reply({ error: "Appointment not found." }, 404);

    const { data: business, error: businessError } = await admin
      .from("businesses")
      .select("id,name,owner_user_id,timezone,email")
      .eq("id", appointment.business_id)
      .maybeSingle();
    if (businessError || !business || business.owner_user_id !== auth.user.id) {
      return reply({ error: "Not authorized." }, 403);
    }

    if (status === "cancelled") {
      const { data: pendingPayments, error: paymentLookupError } = await admin.from("payments").select("id,stripe_checkout_session_id").eq("appointment_id", appointment.id).eq("status", "pending");
      if (paymentLookupError && paymentLookupError.code !== "PGRST205" && paymentLookupError.code !== "42P01") throw paymentLookupError;
      const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
      for (const payment of pendingPayments || []) {
        if (stripeKey && payment.stripe_checkout_session_id) {
          const expired = await fetch("https://api.stripe.com/v1/checkout/sessions/" + payment.stripe_checkout_session_id + "/expire", { method: "POST", headers: { Authorization: "Bearer " + stripeKey } });
          if (!expired.ok) console.error("Could not expire pending Stripe checkout", expired.status);
        }
        await admin.from("payments").update({ status: "expired", updated_at: new Date().toISOString() }).eq("id", payment.id).eq("status", "pending");
      }
    }

    const [{ data: customer }, { data: service }, { data: staff }] = await Promise.all([
      admin.from("customers").select("full_name,email").eq("id", appointment.customer_id).maybeSingle(),
      admin.from("services").select("name").eq("id", appointment.service_id).maybeSingle(),
      admin.from("staff").select("display_name").eq("id", appointment.staff_id).maybeSingle(),
    ]);

    if (!customer?.email) return reply({ ok: true, sent: false, reason: "customer_email_missing" });

    const apiKey = Deno.env.get("RESEND_API_KEY");
    const from = Deno.env.get("BOOKLY_EMAIL_FROM");
    if (!apiKey || !from) return reply({ ok: true, sent: false, reason: "email_provider_not_configured" });

    const dateLabel = new Intl.DateTimeFormat("en-GB", {
      timeZone: business.timezone || "Europe/Rome",
      dateStyle: "long",
      timeStyle: "short",
    }).format(new Date(appointment.starts_at));

    const confirmed = status === "confirmed";
    const subject = confirmed
      ? `Appointment confirmed — ${business.name}`
      : `Appointment cancelled — ${business.name}`;

    const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#182230">
      <h2>${confirmed ? "Your appointment is confirmed" : "Your appointment has been cancelled"}</h2>
      <p>Hello ${esc(customer.full_name)},</p>
      <p>${confirmed ? "The business has confirmed your appointment." : "The business has cancelled your appointment."}</p>
      <p><b>Business:</b> ${esc(business.name)}<br>
      <b>Service:</b> ${esc(service?.name || "Appointment")}<br>
      <b>Team member:</b> ${esc(staff?.display_name || "Team")}<br>
      <b>Date and time:</b> ${esc(dateLabel)}</p></div>`;

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [customer.email],
        subject,
        html,
        ...(Deno.env.get("BOOKLY_EMAIL_REPLY_TO")
          ? { reply_to: Deno.env.get("BOOKLY_EMAIL_REPLY_TO") }
          : {}),
      }),
    });

    if (!response.ok) {
      console.error("Email provider rejected status message", response.status, await response.text());
      return reply({ ok: true, sent: false, reason: "provider_rejected" });
    }
    return reply({ ok: true, sent: true });
  } catch (error) {
    console.error("appointment status email error", error);
    return reply({ error: "Unable to send appointment update." }, 500);
  }
});