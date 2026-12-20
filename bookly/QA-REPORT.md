# BOOKLY PRO — QA Report

## Current authoritative status — 0.7.2-rc1

This section is the current release snapshot. The dated entries below are the verification history for earlier candidates and must not override this summary.

- The distributable 0.7.2-rc1 ZIP contains the frontend, base schema, migrations 0.6.0 through 0.7.2, nine Edge Functions, configuration example and buyer documentation.
- The package archive integrity check passed. The buyer ZIP excludes the live `config.js`; it contains only `config.example.js` with placeholders. No service-role key, Stripe secret, Resend key, Google OAuth secret or private key is included.
- Inline JavaScript syntax validation passed for the HTML pages in the package. GitHub Actions run 243 completed Deno type-checking and JavaScript validation successfully.
- The public booking source confirms a valid booking immediately when online payments are disabled. If full payment or a deposit is enabled, the appointment remains pending payment until a verified Stripe webhook confirms payment.
- Google Calendar is optional. The core booking workflow does not require the seller's Google account or the buyer's Google credentials. A buyer who enables sync must configure their own Google Cloud OAuth client and encryption key; real OAuth/Calendar operations have not yet been certified against a live buyer account.
- Stripe, Resend and production Supabase Auth email delivery require credentials and configuration owned by the buyer. Their production provider flows have not been fully certified in a clean buyer installation.
- The demo backend is a development environment in the isolated `bookly_pro` schema of the ORVEX ERP Supabase project. It is not a production tenant and must not receive real customer data. Buyers must create a dedicated Supabase project.
- Release status remains **release candidate**, not production-certified. Before claiming a fully verified installation, complete the clean-install Auth, booking/customer portal and relevant provider tests listed in the marketplace checklist.


Date: 2026-12-20
Candidate: 0.7.2-rc1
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


## Follow-up verification — 2026-12-14

- [x] Fixed the weekly opening-hours update in `admin.html`: validate all enabled-day time ranges, insert replacement rows before deleting existing rows, and attempt cleanup of the newly inserted rows if deletion of old rows fails. This prevents the previous delete-first data-loss path.
- [x] Revalidated the revised handler order in the distributable source archive: insert occurs before delete.
- [x] Re-ran Node.js syntax checks on every inline script in `admin.html`, `booking.html` and `index.html`; all passed.
- [x] Re-ran source ZIP integrity validation; passed.
- [x] Ran a transactional live-database smoke test on the connected QA project for working-hours insert/replacement and the appointment overlap exclusion constraint. The transaction was rolled back; no QA rows were retained.
- [x] Confirmed all eight `bookly_pro` application tables remain empty after the rollback.
- [x] Retrieved the deployed source for all three Edge Functions again and compared it byte-for-byte with GitHub `main`; all three still match. No function deployment was needed.
- [x] Confirmed the authenticated role has schema USAGE and the anon role does not; no anonymous table grants were added.
- [ ] Live HTTP smoke tests remain blocked in this environment: outbound DNS resolution failed, and the connected Supabase integration does not expose a direct function-invocation action. Therefore catalog/booking/status-email HTTP responses are not claimed as tested in this pass.
- [ ] The actual PostgREST Exposed schemas setting and Resend secrets/delivery remain inaccessible through the available project connection. These must be checked on the buyer's dedicated Supabase installation; do not treat them as verified on the shared QA project.

**Updated release decision:** the source-level regression and transactional database checks pass. BOOKLY PRO remains a release candidate, not a fully production-certified marketplace release, until the live API/auth/email smoke tests and authentic working-product screenshots are completed on a dedicated installation.

## Follow-up verification — 2026-12-14 (workspace initialization)

- [x] Reviewed Supabase request logs for the connected owner workspace: the authenticated reads for businesses, services, staff, appointments, customers, working hours and blocked times returned HTTP 200.
- [x] Identified a concurrent initialization race: two simultaneous workspace initializations could both observe no business row; one insert succeeded and the other received a duplicate-slug HTTP 409.
- [x] Patched `admin.html` to recover from PostgreSQL unique-violation code `23505` by re-fetching the already-created business for the authenticated owner. Other insert errors still surface normally.
- [x] Verified the patched source is committed on GitHub main (commit `6cbe72cfa93064da45a06006095ae07ec05d8e66`).
- [ ] Browser reload after this commit and live public catalogue/booking HTTP tests are still required. No services, staff, opening hours or test appointments have been inserted into the shared Trading Journal project.
- [ ] Resend secrets and actual production email delivery remain unverified; do not claim email readiness.

## Public demo setup — 2026-12-14

- [x] Configured a synthetic public demo business in the isolated `bookly_pro` schema of the seller's shared development project: `BOOKLY PRO Demo Studio`, slug `bookly-pro-demo`, timezone `Europe/Rome`, currency `EUR`.
- [x] Added one clearly labelled sample service (`Demo consultation`, 30 minutes, EUR 25), one sample team member (`Demo team`) and Monday–Friday sample opening hours (09:00–17:00).
- [x] Verified the resulting database state: 1 active service, 1 active team member, 5 active opening-hour rows and 0 appointments.
- [x] Added the public demo URL to README and marketplace listing metadata.
- [ ] The public browser flow and a real guest booking still need an HTTP/browser smoke test. These sample records are for demonstration only; this shared project must not store buyer/customer production data.


## Live demo verification — 2026-12-14 (public catalogue)

- [x] Supabase project status confirmed ACTIVE_HEALTHY (PostgreSQL 17).
- [x] Public demo catalogue Edge Function is ACTIVE (version 3, JWT verification disabled as intended for public GET catalogue).
- [x] Live Edge Function logs show CORS preflight `OPTIONS` HTTP 200 and public catalogue `GET` HTTP 200 for `business=bookly-pro-demo`.
- [x] All six catalogue backend reads (business, active services, active staff, active working hours, appointments and blocked times) returned HTTP 200 in the same request window.
- [x] Verified demo records: one business, one active service, one active team member, five active working-hours rows and zero appointments.
- [x] Verified all eight application tables have RLS enabled and eight owner/service-role policies exist. Owner policies use `auth.uid()`; `anon` has no schema USAGE and no direct table grants.
- [x] Verified one appointment overlap exclusion constraint is present.
- [ ] This log evidence confirms the public catalogue API response, not a complete visual browser test or a guest booking POST. No test appointment was created.
- [ ] Clean-install signup/sign-in/password-recovery, real booking POST, and production email delivery remain unverified in a dedicated buyer project. Resend secrets and SMTP settings are not readable through the connected project tools.

### Current shared-project advisory

Supabase reports leaked-password protection disabled in the shared development project. It was intentionally not changed because Auth settings are project-wide and the project is shared with unrelated applications. Enable it in the buyer's dedicated Supabase project before production use.

**Release decision:** public catalogue endpoint and current schema/RLS checks pass. The product remains a release candidate until the remaining dedicated-installation, auth, booking POST, email and genuine screenshot checks are completed.


## Final pre-release verification — 2026-12-14 (17:04 Europe/Rome)

- [x] User visually confirmed the public demo page renders the configured business, service, team member and available schedule.
- [x] Repeated public catalogue request observed in Supabase logs: CORS OPTIONS HTTP 200; catalogue GET HTTP 200; all six underlying PostgREST reads (business, services, staff, working hours, appointments and blocked times) HTTP 200.
- [x] Rechecked database inventory: 8/8 application tables have RLS enabled; 8 owner/service-role policies; one appointment overlap exclusion constraint.
- [x] Rechecked demo fixture: one business, one active service, one active team member, five active working-hours rows.
- [x] Executed a rollback-only database test using a synthetic customer and two overlapping appointments. The second insert was rejected by the exclusion constraint as expected; transaction rolled back.
- [x] Verified after rollback that the demo has zero test customers and zero appointments; no synthetic booking data retained.
- [x] Confirmed deployed Edge Functions remain ACTIVE: public catalogue v3 (verify_jwt=false), public booking v3 (verify_jwt=false), appointment status email v1 (verify_jwt=true).
- [ ] A real HTTP guest booking POST has not been executed in this final pass because the connected Supabase toolset exposes log/database operations but no direct Edge Function invocation action. Do not mark the current shared demo as having passed a fresh end-to-end booking POST.
- [ ] Clean-install signup/sign-in/password-recovery and production SMTP/Resend delivery remain buyer-installation release gates; project secrets cannot be read through the available connection.

### Project-level advisories

- Supabase security advisor reports leaked-password protection disabled on the shared project. This setting is project-wide and was deliberately not changed because this project also hosts unrelated applications. Enable it on each buyer's dedicated Supabase project.
- Supabase security advisor also reports two RLS-enabled tables without policies in the unrelated public schema; these are outside BOOKLY PRO and were not modified.
- Performance advisor reports several currently unused indexes in the BOOKLY schema. This is informational for a low-volume new installation; no indexes were removed.

**Final decision:** public catalogue and browser rendering are confirmed; schema/RLS and overlap protection checks pass. BOOKLY PRO is still a release candidate. Do not describe this shared development configuration as production-ready. Marketplace submission should wait until the distributable archive is regenerated from the latest source and genuine product screenshots plus the clean-install/auth/email gates are completed or explicitly disclosed as buyer setup requirements.


## Distributable archive verification — 2026-12-14

- [x] Retrieved the GitHub Actions source artifact built from commit `b95fff0cc849300d6a66d2ad0d2df2d0cec9f229`.
- [x] Extracted and tested the nested source ZIP; all archive entries passed CRC/integrity checks.
- [x] Confirmed the distributable contains the SQL schema, admin workspace, public booking page, demo simulator, safe configuration template and all three Edge Function sources.
- [x] Confirmed the live demo `config.js` (project URL/key) is excluded from the distributable.
- [x] Checked inline JavaScript syntax with Node.js for `admin.html`, `booking.html`, `index.html` and `config.example.js`; all passed.
- [x] Rebuilt a final source archive with the corrected README and marketplace checklist; the final archive checksum is recorded separately at handoff.
- [ ] The fresh final public booking POST, clean-install Auth smoke tests and production email delivery remain unverified. Archive integrity and static syntax checks do not replace these runtime tests.


## Verification update — 2026-12-15

- [x] Confirmed the existing Supabase project `Trading Journal` (ref `gquznadnquwbkmieaema`) is ACTIVE_HEALTHY in `eu-west-1`; no additional Supabase project was created.
- [x] Confirmed the isolated application schema `bookly_pro` exists with eight application tables and RLS enabled on all eight.
- [x] Confirmed eight scoped RLS policies are present: owner-scoped policies for businesses, services, staff, customers, appointments, working hours and blocked times; service-role-only access for public booking attempts.
- [x] Confirmed the demo fixture remains intact: one demo business, one active service, one active team member and five weekday working-hours rows.
- [x] Confirmed zero customers, zero appointments, zero blocked-time rows and zero public booking-attempt rows after the rollback-only overlap test.
- [x] Ran a rollback-only database test on 2026-12-15: a second appointment overlapping the first for the same staff member was rejected by the database exclusion constraint. The transaction was rolled back.
- [x] Confirmed all three deployed BOOKLY Edge Functions are ACTIVE. The deployed `bookly-public-booking` source matches the GitHub `main` source byte-for-byte (deployed function version 3).
- [x] Reconfirmed Supabase logs from 2026-12-14 show public catalogue CORS preflight and GET requests returning HTTP 200, with all six catalogue data reads returning HTTP 200. Earlier owner-workspace reads for all six authenticated tables also returned HTTP 200.
- [x] Confirmed the GitHub Pages source tree contains the BOOKLY demo, owner workspace, public booking page, live configuration, SQL schema and all three Edge Function sources under `Mysite/bookly/`.
- [ ] A fresh public guest-booking HTTP POST has not been run in this pass. Do not claim a new end-to-end booking test.
- [ ] Supabase Auth sign-up/sign-in/password-recovery and live Resend email delivery are not freshly verified. Project secrets cannot be read through the available connection.
- [ ] The shared Trading Journal project is a development/demo environment. Do not use it for real customer appointments; production/customer deployments require a dedicated Supabase project and their own Auth email and Resend configuration.

**Current decision:** the existing Trading Journal backend and BOOKLY demo configuration are present and healthy; no new Supabase project or destructive database change is needed. The remaining release blockers are fresh live booking POST, production Auth/email configuration, and real screenshots/clean-install validation.

## Live backend/database smoke tests — 2026-12-15

- [x] Supabase project status checked: `ACTIVE_HEALTHY`, region `eu-west-1`.
- [x] Verified the public client config uses the project URL and a publishable key (no service-role key in the browser config).
- [x] Verified all three BOOKLY Edge Functions are deployed and ACTIVE: public catalogue v3, public booking v3, appointment-status email v1.
- [x] Verified deployed public-booking function source matches the repository source (SHA-256 `eb820849d28bb681b3fb82228fb52683258d59910bfff222f83892ce78c23c21`).
- [x] Verified the booking page wires the catalogue GET and booking POST calls to the correct function slugs and sends service, staff, start time, customer name/email/phone/note.
- [x] Verified owner RLS in rollback-only sessions: the configured owner sees exactly one demo business; a different authenticated UUID sees zero.
- [x] Verified database booking lifecycle in a rollback-only transaction: test customer insert, pending appointment insert and transition to confirmed all succeeded. Transaction rolled back; no test records retained.
- [x] Verified overlap exclusion constraint rejects a second appointment for the same staff member that overlaps the first. Transaction rolled back.
- [x] Confirmed final persistent data counts remain clean: one demo business, one service, one staff member, five working-hours rows, zero customers, zero appointments, zero blocked times, zero public booking attempts.
- [ ] Direct live HTTP invocation of the public catalogue and booking POST from a browser/client was not executable through the connected tools in this session. Historical logs show successful catalogue GET/CORS requests, but this is not a substitute for a fresh public booking submission.
- [ ] Live sign-up/login/password-recovery and Resend email delivery remain unverified in this pass because no test mailbox/account or secret inspection is available.

**Collaudo verdict:** database integrity, owner isolation, booking persistence/status transition and overlap protection PASS. Public frontend-to-Edge-Function guest booking and live email delivery remain NOT VERIFIED. Do not mark the product as fully release-ready until those two end-to-end checks are completed.

## Live guest booking and customer email confirmation — 2026-12-15

- [x] User submitted a real guest booking through the live public booking page.
- [x] The page returned the success message confirming that a confirmation email had been sent.
- [x] User confirmed the email arrived in the test mailbox.
- [x] This confirms the public booking request and customer notification path worked in the connected demo configuration at the time of the test.
- [ ] Delivery to the business notification address was not independently confirmed in this test.
- [ ] Resend test-mode restrictions still apply. Arbitrary customer/business recipients require the buyer's own verified sender domain and production Resend configuration.
- [ ] Clean-install owner sign-up, sign-in and password-recovery tests remain outstanding.

**Updated assessment:** the live guest booking and customer test-email path have now passed in the connected demo. This does not replace a clean buyer-project installation test or production sender-domain verification.


## Automatic confirmation of available public bookings — 2026-12-15
- [x] Public booking Edge Function now writes new public appointments with status `confirmed`, not `pending`.
- [x] Existing database exclusion constraint `appointments_staff_no_overlap` verified on the connected Trading Journal project; it rejects overlapping time ranges for the same team member for every non-cancelled appointment.
- [x] The server still checks opening hours, blocked periods and current appointments before insert; the database constraint remains the final concurrency guard if two requests race.
- [x] Customer-facing success message now says the appointment is confirmed, not awaiting business approval.
- [x] Customer confirmation email and business notification copy updated to reflect an already-confirmed appointment.
- [ ] Fresh live booking POST, race-condition test and both production email inboxes still need end-to-end verification after deployment.


## BOOKLY PRO 0.5.0-rc1 — workspace and customer experience update (2026-12-20)

### Implemented
- [x] Added a searchable customer directory with customer contact details, appointment counts and latest appointment.
- [x] Added CSV export for customer records and the booking register.
- [x] Added appointment lifecycle actions for completed and no-show outcomes, while retaining confirmation and cancellation notifications only for the statuses that have customer email templates.
- [x] Added dashboard indicators for today's appointments and the combined value of confirmed/completed appointments. This is a booking-value metric, not a payment ledger or collected revenue.
- [x] Public booking submissions now reuse an existing customer record for the same business and email address, allowing repeat bookings to build a customer history instead of creating a new record each time.
- [x] Added Google Calendar and iCalendar (.ics) actions to the customer booking success screen.
- [x] Updated the product landing page, README, marketplace copy and owner guide to describe the actual capabilities and current exclusions.
- [x] Bumped the release candidate to 0.5.0-rc1.

### Static verification
- [x] Parsed inline JavaScript in admin.html, booking.html, index.html and bookly-product/index.html with the JavaScript engine; no syntax errors remain.
- [x] Checked that the customer directory, CSV actions, booking outcome statuses and calendar export are present in the committed source.
- [x] Checked that the booking Edge Function reuses customer records by business/email and only removes a customer row after a failed appointment insert when that row was created by the current request.

### Not claimed as verified
- [ ] A new live booking transaction and calendar-import test were not run after these changes.
- [ ] A clean buyer-project installation, Auth SMTP, production Resend delivery and independent browser/device tests remain release gates.
- [ ] Online payments, deposits, SMS/WhatsApp, Google/Apple calendar synchronization, recurring appointments, waitlists and native mobile apps remain excluded. Google Calendar/iCalendar here means an export action after a booking, not two-way synchronization.
- [ ] Customer CSV exports contain personal data; each operator must protect exported files and follow applicable privacy, retention and deletion requirements.

**Release decision:** 0.5.0-rc1 improves the operational workspace and customer journey, but remains a release candidate. Do not market excluded integrations or claim production certification until the remaining live and clean-install checks are completed.


### Customer identity lookup hardening

- [x] Customer identity lookup uses an exact normalized email match scoped to the business.


### Live demo backend deployment — 2026-12-20

- [x] Confirmed the connected Supabase project is ACTIVE_HEALTHY before deployment.
- [x] Deployed the updated `bookly-public-booking` Edge Function to the existing BOOKLY demo project (version 6; JWT verification remains disabled as required for public guest booking).
- [x] Retrieved the deployed function after deployment and compared its complete `index.ts` source with GitHub main; the source matches byte-for-byte.
- [ ] A new guest booking was not submitted after deployment in this pass. No customer/appointment test records were created.


### Team-specific availability — 2026-12-20

- [x] Added owner controls for custom weekly schedules per team member, including explicit closed-day overrides.
- [x] Defined fallback behavior: when no team override exists for a weekday, business opening hours apply; when an override exists, it replaces business hours for that weekday.
- [x] Updated the public catalogue to return active and inactive schedule rows so the customer booking page can distinguish a closed override from no override.
- [x] Updated the customer slot calculation and server-side booking validation to use the same override/fallback rules.
- [x] Parsed inline JavaScript in the admin and public booking pages after the schedule changes; no syntax errors.
- [x] Deployed `bookly-public-catalog` version 5 and `bookly-public-booking` version 7 to the active demo project. Retrieved both deployed functions and confirmed their complete source matches GitHub main byte-for-byte.
- [ ] A live browser booking test for a staff-specific closed day and custom time range remains outstanding.


## BOOKLY PRO 0.6.0-rc1 — payments, reminders and customer self-service (2026-12-20)

### Implemented in source
- [x] Added the 0.6.0 database migration for payment records, Stripe webhook idempotency, high-entropy customer management tokens, notification outbox, payment policy and cancellation deadline.
- [x] Added Stripe Checkout session creation for full payment or configurable deposit; card data remains on Stripe-hosted Checkout and is not stored by BOOKLY.
- [x] Added signed Stripe webhook verification (timestamp tolerance and HMAC-SHA256), amount/currency matching, payment ledger updates, appointment confirmation only after payment is confirmed, and full/partial refund status synchronization from `charge.refunded`.
- [x] Added a token-protected customer portal to view appointment details, pay outstanding reservations, reschedule to validated available times or cancel within the business change deadline.
- [x] Added 24-hour and 2-hour reminder queue entries on appointment confirmation; reminders are cancelled on cancellation and recalculated on rescheduling.
- [x] Added a scheduled reminder worker with a separate cron secret, concurrent claim protection, stale-claim recovery and up to five retries.
- [x] Added Vault-backed pg_cron/pg_net scheduling SQL and buyer setup instructions.
- [x] Added owner payment policy settings, customer change deadline, public URL setting and Stripe payment ledger in the workspace.
- [x] Updated the booking flow to route payment-required appointments through Stripe Checkout and expose the customer portal after successful no-payment bookings.
- [x] Updated the product landing page, marketplace copy, README, installation, owner and email guides.
- [x] Added Deno type-check and inline browser-script syntax validation to the GitHub Actions release build.

### Security and operational decisions
- [x] Customer management links use random 256-bit tokens; only SHA-256 hashes are stored.
- [x] Stripe webhook signature and timestamp are verified before processing; duplicate event IDs are stored and ignored.
- [x] Stripe session amount and currency are compared with the stored payment before confirming the appointment.
- [x] Payment cancellation does not silently refund a customer; owners must review refunds in Stripe. A payment received after cancellation triggers a business alert.
- [x] The existing connected Supabase project is named Trading Journal and contains unrelated application data. No 0.6.0 migration was applied, no Stripe/Resend/cron secrets were added, and no new BOOKLY functions were deployed there. The shared demo remains on its previous backend until a dedicated BOOKLY project is prepared.
- [x] Existing demo workspace is backward-compatible: the Payments tab explains that migration is required, and payment settings stay disabled when the 0.6.0 table is absent.

### Validation status
- [x] Inline browser JavaScript parsed successfully for admin.html, booking.html and customer.html after the latest UI changes.
- [x] Public booking page now displays the configured full-payment/deposit policy and redirects payment-required bookings to Checkout.
- [x] Build pipeline was extended to type-check every Edge Function with Deno and validate inline JavaScript before packaging.
- [x] The first Deno CI run found a strict TypeScript optional-value issue in customer rescheduling; it was corrected in commit `7f552a8a3988f01a7be33af01199a39302aad4ce`. Follow-up GitHub Actions run `50665609509` completed successfully: all seven Edge Functions passed Deno type-checking, all inline browser scripts passed syntax validation, and the distributable ZIP was created.
- [ ] Stripe test-mode payment and webhook round-trip have not been run: no Stripe credentials or dedicated BOOKLY project were provisioned.
- [ ] Customer portal live view/reschedule/cancel has not been run against the 0.6.0 database migration.
- [ ] Resend 24-hour/2-hour reminder delivery and the scheduled Cron worker have not been activated; no buyer email or cron secrets were added.
- [ ] Production live payments, real refunds and provider compliance settings must be validated by the buyer on their own Stripe account.

**Release decision:** BOOKLY PRO 0.6.0-rc1 now contains the complete source workflows for Stripe full/deposit payments, customer self-service and scheduled email reminders. It is not yet a production-activated installation or certified release. Apply the migration and configure providers only on a dedicated BOOKLY Supabase project, then complete the live Stripe, portal and reminder tests before accepting real customer bookings.


### CI confirmation — 2026-12-20

- [x] Deno type-check succeeded for all seven Supabase Edge Functions.
- [x] Inline browser JavaScript validation succeeded for admin.html, booking.html, customer.html, index.html and the product landing page.
- [x] GitHub Actions release packaging completed successfully for the 0.6.0 source set; the build artifact is retained in Actions for 14 days.
- [x] Final executable source snapshot, including team-schedule replacement safety, payment URL preflight and customer portal availability refresh, passed GitHub Actions run `50666010753` (run 186): all seven Edge Functions passed Deno type-checking, all inline browser scripts passed syntax validation, and the distributable ZIP was created.


### Final source validation — 2026-12-20

- [x] Release build commit: `7a7c08d38fffb729efa5186ce8b9fc5e4d2d6463`.
- [x] Deno type-check passed for all seven Edge Functions.
- [x] Browser JavaScript syntax validation passed for admin, booking, customer portal, demo and product landing pages.
- [x] Source archive created successfully; the downloaded archive is independently integrity-tested before delivery.
- [ ] Dedicated Supabase migration, Stripe test checkout/webhook, Resend reminders and real customer portal transactions remain buyer-environment go-live tests, not source-build failures.


## Google Calendar integration — 2026-12-20 (0.7.2-rc1 implementation)

- [x] Added the 0.7.0 database migration for per-business Google connection metadata, encrypted-token storage fields, OAuth state and appointment sync queue.
- [x] Added server-side OAuth start/callback/status/disconnect flow. OAuth state is random, single-use, time-limited and bound to the signed-in owner/business.
- [x] Refresh tokens are encrypted with AES-GCM using the installation-specific `GOOGLE_TOKEN_ENCRYPTION_KEY`; no Google token or client secret is exposed to browser code.
- [x] Added a scheduled queue worker to create/update/delete BOOKLY-owned Google Calendar events for confirmed/cancelled appointments, with retries.
- [x] Added Google FreeBusy checks to the public catalogue and repeated the check server-side when a customer submits a booking.
- [x] Added owner Settings controls to connect/reconnect and disconnect Google Calendar.
- [x] Updated README, installation guide, owner guide and marketplace listing for the 0.7.1 candidate.
- [ ] Google Cloud OAuth consent, real OAuth callback, refresh-token renewal/revocation, Calendar event writes/deletes, FreeBusy behavior and timezone edge cases have **not** been exercised against a real Google account.
- [x] Supabase 0.6.0, 0.7.0, 0.7.1 and 0.7.2 migrations have been applied to the existing ORVEX ERP Supabase project, strictly within the isolated `bookly_pro` schema. The original BOOKLY base schema was already present; all BOOKLY tables remain empty. No ORVEX ERP application tables were changed, and the shared `Trading Journal` project was not accessed or changed.
- [ ] Google OAuth credentials and the token encryption key have not been created or stored for any installation. The buyer/operator must configure them as documented.
- [x] GitHub Actions release build run 232 completed successfully: Deno type-check passed for all Edge Functions, inline browser JavaScript validation passed, and the distributable archive was created. The OAuth scopes are `calendar.events.owned` plus `calendar.freebusy`.
- [x] Downloadable source ZIP regenerated from GitHub `main`: 43 files, 278,844 uncompressed bytes, archive integrity check passed.

**Release decision:** Google Calendar is implemented in source and its OAuth/sync functions are deployed to the demo backend, but real Google OAuth and Calendar API operations are not yet configured or end-to-end certified. The demo backend now runs in the isolated `bookly_pro` schema of the ORVEX ERP project; it is not a dedicated production customer project. BOOKLY PRO remains a release candidate pending real Google OAuth/Calendar tests, buyer-side Stripe and email configuration, and a clean buyer-install test.

- [x] Browser inline JavaScript in the current `admin.html` and `booking.html` was independently syntax-checked after the integration changes; both scripts parsed successfully.


## Demo backend deployment — 2026-12-20 (BOOKLY 0.7.2-rc1)

- [x] Confirmed the ORVEX ERP Supabase project already contained the BOOKLY base schema in `bookly_pro`; all eight base tables had zero rows.
- [x] Applied the 0.6.0 payment/customer-portal/reminder migration.
- [x] Applied the 0.7.0 Google Calendar connection/sync-queue migration.
- [x] Applied the 0.7.1 Vault-backed cron authentication migration.
- [x] Deployed all nine BOOKLY production Edge Functions. All report ACTIVE; JWT verification is enabled only for the authenticated appointment-status email endpoint.
- [x] Connected the public BOOKLY `config.js` to the ORVEX ERP project URL and its publishable key. No service-role key or other secret is exposed in the browser config.
- [x] Enabled pg_cron and pg_net; Vault was already installed. Created the reminder and Google Calendar sync jobs, both active on a five-minute schedule.
- [x] Stored the project URL, publishable key and random cron bearer token in Supabase Vault.
- [x] Invoked both scheduled workers through pg_net. Google sync returned HTTP 200 with `processed: 0, failed: 0`; reminders returned HTTP 200 with `processed: 0, sent: 0, failed: 0`. This is the expected result while no appointments exist.
- [x] Confirmed the Vault token verification function returns true for the stored token and the worker endpoints accept the Vault-signed cron request.
- [ ] Google OAuth client ID/secret and token encryption key have not been configured; real Google account connection remains pending.
- [ ] Resend and Stripe production secrets have not been configured in this project. Payment and production email delivery remain buyer/provider setup tasks.
- [ ] Supabase issue scan still reports existing ORVEX project-level warnings (Auth leaked-password protection disabled, existing public SECURITY DEFINER RPCs, and btree_gist in public). These predate BOOKLY deployment and were not changed because they belong to the ORVEX ERP project, not the BOOKLY schema.

- [x] 0.7.2 security verification: browser roles cannot SELECT from `bookly_pro.google_calendar_connections`; only `service_role` can read encrypted OAuth token ciphertext. Owner UI uses the authenticated Edge Function status response instead of direct table access.
