-- BOOKLY PRO 0.7.2 — prevent browser access to Google OAuth token ciphertext
-- Apply after 0.7.0 and 0.7.1 migrations.
drop policy if exists "owners read own Google Calendar connection" on bookly_pro.google_calendar_connections;
revoke all on table bookly_pro.google_calendar_connections from anon,authenticated;
