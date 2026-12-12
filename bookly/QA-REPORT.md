# BOOKLY PRO — QA Report

Date: 2026-12-12
Candidate: 0.4.0-rc2
Environment: GitHub Pages frontend + Supabase project test deployment
Scope: isolated temporary QA business only; original business data was not modified.

## Passed checks

- [x] Live owner dashboard URL loads and renders the authentication/workspace interface.
- [x] Live public booking page loads when supplied a valid business slug.
- [x] Public catalogue Edge Function returns the expected business, active service, team member and working hours.
- [x] Public catalogue endpoint returns HTTP 404 for an unknown business slug.
- [x] End-to-end public booking completed for a temporary QA business.
- [x] Booking request persisted as a pending appointment with the expected UTC timestamp (10:00 Europe/Rome = 09:00 UTC on the test date).
- [x] Customer-facing confirmation message rendered after successful submission.
- [x] PostgreSQL exclusion constraint rejected a second overlapping appointment for the same staff member.
- [x] Owner RLS claim can read its own business; a different synthetic user claim sees zero businesses.
- [x] All eight application tables have RLS enabled.
- [x] Authenticated users cannot access the internal booking-attempt table; `service_role` retains the required access.
- [x] ZIP extracted in a clean directory; inline JavaScript in admin.html, booking.html and index.html passed Node syntax checks.
- [x] ZIP excludes the live config.js and contains config.example.js instead.\n- [x] Booking endpoint upgraded to send guest confirmation and business notification through Resend when configured.\n- [x] Authenticated owner-only Edge Function deployed for customer confirmation/cancellation emails.\n- [ ] Actual email delivery not yet verified: Resend API key and verified sender address have not been configured in this environment.

## Cleanup

The temporary QA business, test service, staff member, working-hours row, customer and appointment were deleted. Follow-up queries confirmed zero QA businesses, customers and appointments remained. The original business row remained intact.

## Remaining release gates

- Configure and verify production Supabase Auth SMTP/email delivery and allowed redirect URLs. The current account is already marked confirmed in Supabase; this does not prove a confirmation email was received.
- Test signup, sign-in and password-reset email delivery using a fresh test mailbox.
- Test dashboard CRUD operations through the authenticated UI with two real owner accounts, including cross-tenant denial.
- Provision a dedicated Supabase project for each production installation; the current QA deployment is not the buyer's production environment.
- Capture genuine marketplace screenshots and verify third-party asset redistribution rights.
- Rebuild and re-test the final ZIP after any subsequent code changes.

## Product scope exclusions

SMS, payment processing, Google Calendar synchronization, recurring appointments and native mobile apps are not implemented. Transactional email code is implemented but requires buyer Resend credentials and a real delivery test before production.
