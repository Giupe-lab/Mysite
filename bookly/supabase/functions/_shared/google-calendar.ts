import { createClient } from "npm:@supabase/supabase-js@2";

export function serviceDb() {
  const url = Deno.env.get("SUPABASE_URL") || "";
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY") || "";
  if (!url || !key) throw new Error("Supabase server configuration is missing");
  return createClient(url, key, { db: { schema: "bookly_pro" }, auth: { persistSession: false, autoRefreshToken: false } });
}
function encryptionKey() {
  const raw = Deno.env.get("GOOGLE_TOKEN_ENCRYPTION_KEY") || "";
  if (!raw) throw new Error("GOOGLE_TOKEN_ENCRYPTION_KEY is not configured");
  const bytes = Uint8Array.from(atob(raw), c => c.charCodeAt(0));
  if (bytes.length !== 32) throw new Error("GOOGLE_TOKEN_ENCRYPTION_KEY must be base64-encoded 32-byte key material");
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}
export async function decryptRefreshToken(ciphertext: string, iv: string) {
  const key = await encryptionKey();
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: Uint8Array.from(atob(iv), c => c.charCodeAt(0)) }, await key, Uint8Array.from(atob(ciphertext), c => c.charCodeAt(0)));
  return new TextDecoder().decode(clear);
}
export async function encryptRefreshToken(token: string) {
  const key = await encryptionKey(), iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key, new TextEncoder().encode(token));
  const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
  return { ciphertext: b64(new Uint8Array(cipher)), iv: b64(iv) };
}
export async function getGoogleAccessToken(db: ReturnType<typeof serviceDb>, businessId: string) {
  const { data: connection, error } = await db.from("google_calendar_connections").select("*").eq("business_id", businessId).maybeSingle();
  if (error) throw error;
  if (!connection) return null;
  try {
    const refresh = await decryptRefreshToken(connection.refresh_token_ciphertext, connection.refresh_token_iv);
    const body = new URLSearchParams({ client_id: Deno.env.get("GOOGLE_CLIENT_ID") || "", client_secret: Deno.env.get("GOOGLE_CLIENT_SECRET") || "", refresh_token: refresh, grant_type: "refresh_token" });
    const response = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
    const payload = await response.json();
    if (!response.ok || !payload.access_token) {
      if (payload.error === "invalid_grant") await db.from("google_calendar_connections").update({ status: "needs_reauth", last_error: "Google authorization expired. Reconnect the calendar.", updated_at: new Date().toISOString() }).eq("business_id", businessId);
      throw new Error(payload.error_description || payload.error || "Unable to refresh Google access token");
    }
    await db.from("google_calendar_connections").update({ status: "connected", last_error: null, updated_at: new Date().toISOString() }).eq("business_id", businessId);
    return { accessToken: payload.access_token as string, connection };
  } catch (error) {
    throw error;
  }
}
export async function googleFreeBusy(accessToken: string, calendarId: string, timeMin: string, timeMax: string, timezone: string) {
  const response = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
    method: "POST",
    headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
    body: JSON.stringify({ timeMin, timeMax, timeZone: timezone, items: [{ id: calendarId }] })
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error?.message || "Google Calendar availability request failed");
  const calendars = payload.calendars || {};
  const calendar = calendars[calendarId] || calendars.primary || {};
  if (calendar.errors?.length) throw new Error(calendar.errors[0].reason || "Unable to read Google Calendar availability");
  return (calendar.busy || []).map((item: { start: string; end: string }) => ({ starts_at: item.start, ends_at: item.end }));
}
