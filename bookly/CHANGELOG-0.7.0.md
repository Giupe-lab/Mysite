# BOOKLY PRO — Changelog

## 0.7.0-rc1 — 2026-12-20

### Added
- Optional Google Calendar connection from the owner workspace using Google OAuth 2.0.
- Encrypted server-side refresh-token storage using an installation-specific AES-GCM key.
- Automatic create/update/delete of BOOKLY appointment events in the connected primary Google Calendar.
- A retryable sync queue processed by a Supabase Cron worker.
- Google Calendar FreeBusy checks in public availability and server-side booking validation.
- Owner controls to connect, reconnect and disconnect the Google account.

### Security and behavior
- OAuth state is random, single-use, time-limited and bound to the signed-in business owner.
- Google scopes are limited to owned calendar events and calendar free/busy.
- Customer names and contact details are not copied into Google event titles or descriptions.
- BOOKLY remains the source of truth. Google edits do not change BOOKLY appointment records.
- External Google busy periods block availability but are not imported as BOOKLY appointments.
- The integration uses the primary calendar; secondary calendar selection is not included.

### Required buyer setup
- Apply the 0.7.0 Google Calendar SQL migration after the 0.6.0 migration.
- Enable Google Calendar API and configure a Web OAuth client in Google Cloud.
- Configure the exact Supabase Edge Function callback URI in Google Cloud.
- Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_TOKEN_ENCRYPTION_KEY in Supabase Edge Function Secrets.
- Deploy bookly-google-calendar and bookly-google-sync.
- Configure BOOKLY_CRON_SECRET and install the Google sync cron job from database/scheduling.sql.

### Release status
This is a release candidate. Real Google OAuth, token refresh/revocation, Calendar API event operations, FreeBusy conflict behavior, clean-install migration and production cron execution still require end-to-end testing with a dedicated buyer/test Supabase project and Google account. No existing shared Supabase project was modified.
