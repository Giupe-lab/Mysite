# BOOKLY PRO — QA Report

Date: 2026-12-13
Candidate: 0.4.0-rc10
Hotfix: booking Edge Function version 6 now treats Resend transport failures as non-fatal after a booking is committed, preventing false booking failures and duplicate customer retries.
Environment: GitHub Pages frontend + isolated BOOKLY PRO schema on Supabase project
Scope: temporary QA business only; other application schemas and data were not modified.

## Passed checks

- [x] Live demo, owner dashboard and public booking page load.
- [x] Public catalogue returns the expected business, active service, staff and working hours.
- [x] Unknown business slug is rejected.
- [x] Customer can submit a public booking as a guest without creating an account.
- [x] Booking is persisted with the expected appointment data.
- [x] Customer receives the booking-request email in the configured test environment.
- [x] Email-provider network failures are caught and reported as notification failures without turning a successfully saved booking into an HTTP 500.
- [x] Business receives the new-booking notification email.
- [x] Owner can confirm and cancel an appointment from the dashboard.
- [x] Customer receives the appointment status email after the owner changes the status.
- [x] Browser CORS preflight for the status-email function works after deployment version 7.
- [x] PostgreSQL exclusion constraint rejects overlapping appointments for the same staff member.
- [x] Added a dedicated `blocked_times(business_id)` index to cover the business foreign key and tenant-scoped blocked-time queries; applied and verified on the QA database.
- [x] Owner-scoped RLS impersonation test: owner sees their business; a different authenticated UUID sees zero businesses. All eight application tables have RLS enabled.
- [x] Booking form escapes API-provided service and team-member names before inserting option HTML.
- [x] Password-recovery redirect now uses the current installation host/path instead of the seller's demo URL.
- [x] Booking time conversion rejects nonexistent local times during daylight-saving transitions; spring-forward and normal-time cases were checked with Node.
- [x] Authenticated users cannot access the internal booking-attempt table; service role retains required access.
- [x] Final source ZIP extracted in a clean folder and includes the SQL schema, three production Edge Functions, frontend, configuration example and documentation.
- [x] Live `config.js` and project-specific credentials are excluded from the distributable ZIP.
- [x] Inline JavaScript syntax checks passed for the frontend HTML files.
- [x] Full database install script executed against a temporary isolated `bookly_pro_install_test` schema inside a transaction, then rolled back: 8 tables, 8 RLS policies, 27 indexes, overlap exclusion constraint and RLS enablement verified. This is a transactional schema-install simulation, not a separate Supabase project signup/SMTP test.

## Email production requirements

The successful end-to-end email test used the configured Resend test sender and the verified test recipient. This proves the booking and status notification code paths work. It does not mean the test sender is suitable for a buyer's real customers.

Each buyer must configure their own:
- Supabase Auth email/SMTP delivery for owner registration and password recovery.
- Resend API key as the Supabase secret `RESEND_API_KEY`.
- Verified sender address as `BOOKLY_EMAIL_FROM` (on a domain the buyer controls).
- Optional `BOOKLY_EMAIL_REPLY_TO`.

The Resend test sender `onboarding@resend.dev` is for testing only and must not be used as the production sender for arbitrary customer addresses.

## Buyer setup still required

- Create a dedicated Supabase project for this installation; do not use the seller's test project or a project shared with unrelated applications.
- Apply `database/schema.sql`, expose the `bookly_pro` schema in Supabase API settings and deploy the three Edge Functions as described in README.
- Configure Supabase Auth Site URL and allowed redirect URLs for the buyer's own HTTPS host.
- Add the buyer's own Supabase URL and publishable key to `config.js`.
- Configure the buyer's own Resend sender domain and Supabase Auth email delivery.
- Perform a final smoke test on the buyer's own installation before accepting real customer bookings.

## Remaining project-level security warning

- Supabase Auth leaked-password protection is disabled in the shared QA project. It was not changed because Auth settings are project-wide and the project is shared with ORVEX. Enable leaked-password protection in the buyer's dedicated Supabase project before production use. The existing `btree_gist` extension in the shared QA project is also in `public`; the RC10 install script creates it in `extensions` for a clean project, and the shared extension was not moved.

## Product scope exclusions

SMS, payment processing, Google Calendar synchronization, recurring appointments and native mobile apps are not implemented and are not advertised as included.
