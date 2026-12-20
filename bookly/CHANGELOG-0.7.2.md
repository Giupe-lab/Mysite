# BOOKLY PRO — Changelog

## 0.7.2-rc1 — 2026-12-20

### Security hardening
- Removed direct SELECT access to `bookly_pro.google_calendar_connections` for both `anon` and `authenticated` roles.
- Removed the owner SELECT policy from the OAuth connection table. The owner UI reads only the safe connection status returned by the authenticated `bookly-google-calendar` Edge Function.
- Encrypted Google OAuth refresh-token ciphertext and IV remain server-side only; only `service_role` can read connection rows.

### Database and verification
- Added migration `2026-12-20-bookly-0.7.2-google-token-privacy.sql`.
- Applied the migration to the BOOKLY demo schema in the ORVEX ERP Supabase project.
- Verified privileges: authenticated SELECT = false; anon SELECT = false; service_role SELECT = true.
- No ORVEX ERP application tables or Trading Journal project were changed.
