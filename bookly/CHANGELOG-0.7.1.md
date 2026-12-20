# BOOKLY PRO — Changelog

## 0.7.1-rc1 — 2026-12-20

### Added and deployed
- Vault-backed authentication for the reminder and Google Calendar sync workers. A random bearer token is generated inside Supabase Vault; workers validate it through a restricted service-role-only RPC.
- Automatic five-minute Supabase Cron schedules for email reminders and Google Calendar sync queue processing.
- BOOKLY demo backend connected to the existing ORVEX ERP Supabase project through the isolated `bookly_pro` schema. The original BOOKLY base tables were already present and empty.
- All nine BOOKLY production Edge Functions deployed and ACTIVE in the demo project.
- 0.6.0, 0.7.0 and 0.7.1 migrations applied successfully to the BOOKLY schema.
- Worker smoke tests passed through pg_net: Google sync HTTP 200 (`processed: 0, failed: 0`); reminders HTTP 200 (`processed: 0, sent: 0, failed: 0`).

### Security and isolation
- Browser config contains only the Supabase project URL and publishable key; no service-role key or provider secret is exposed.
- BOOKLY tables remain in the separate `bookly_pro` schema; ORVEX ERP application tables were not changed.
- Trading Journal project was not accessed or modified.
- Buyer installations must still use their own dedicated Supabase project. The seller's shared demo backend is not for real customer data.

### Remaining release checks
- Google Cloud OAuth client ID/secret and a unique `GOOGLE_TOKEN_ENCRYPTION_KEY` must be configured before real Google Calendar authorization and event sync can be tested.
- Resend production sender credentials and Stripe test/live credentials are not configured in the demo project.
- Real Google OAuth, Calendar FreeBusy and event create/update/delete behavior require end-to-end testing with a Google account.
- Buyer clean-install, Auth SMTP, Stripe webhook and production email checks remain required before marketplace release.
