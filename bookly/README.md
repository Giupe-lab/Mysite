# BOOKLY PRO — Appointment & Booking Management System

BOOKLY PRO is a responsive, self-hosted appointment booking application for independent professionals and small businesses.

## Release status
- Candidate: 0.7.2-rc1
- The 0.7.2 source adds Google Calendar OAuth, queued appointment-event synchronization and external busy-time checks alongside Stripe Checkout, customer self-service and scheduled email reminders. The public demo is connected to the isolated `bookly_pro` schema inside the existing ORVEX ERP Supabase project; no ORVEX ERP tables were changed, and all BOOKLY business tables are empty. Trading Journal remains untouched. Buyers must install into their own dedicated Supabase project. Google OAuth and real Calendar operations still require the buyer's Google Cloud credentials and end-to-end testing. See `QA-REPORT.md`.
- The distributable ZIP excludes the live `config.js` and includes the base schema, 0.6.0/0.7.0/0.7.1/0.7.2 migrations, Vault-backed scheduling SQL, nine production Edge Functions, customer portal, configuration template and setup documentation.
- Candidate validation includes prior owner-vs-other-user RLS checks, source-level syntax checks and deployment configuration review. Google OAuth and real Calendar API event operations still require Google Cloud credentials; Stripe live-mode and production email delivery require the buyer's provider credentials.
- This is still a release candidate, not yet an approved commercial release; see the remaining release gates.
- Buyer-facing installation, owner and email guides are included in this package. The live guest booking and customer test-email path passed on 2026-12-15; clean-install Auth checks, genuine marketplace screenshots and production sender-domain setup remain outstanding. Complete the release checklist in `MARKETPLACE-LISTING.md` before submitting it to a marketplace.

## Documentation
- `INSTALLATION-GUIDE.md` — buyer installation, Supabase setup, hosting and Edge Function deployment.
- `OWNER-GUIDE.md` — daily use of the business workspace.
- `EMAIL-SETUP.md` — Supabase Auth email and Resend production configuration.
- `QA-REPORT.md` — verification history and known release limitations.
- `MARKETPLACE-LISTING.md` — marketplace copy and submission checklist.
- `CHANGELOG-0.7.0.md`, `CHANGELOG-0.7.1.md` and `CHANGELOG-0.7.2.md` — release notes and buyer setup requirements.

## Live preview
- Interactive demo: https://giupe-lab.github.io/Mysite/bookly/
- Owner workspace preview: https://giupe-lab.github.io/Mysite/bookly/admin.html
- Public booking page template (requires a configured business slug): https://giupe-lab.github.io/Mysite/bookly/booking.html?business=YOUR-BUSINESS-SLUG

The interactive preview includes browser-only sample records. The owner workspace and public booking demo are connected to the existing ORVEX ERP Supabase project through the isolated `bookly_pro` schema; that schema currently contains no business or customer records. This is a shared development/demo backend, not a production customer environment. Buyers must install into their own dedicated Supabase project.

## Features
- Owner registration, email/password sign-in and password recovery with Supabase Auth
- Business profile, public booking slug and timezone
- Service catalogue with prices, durations and active/inactive status
- Team member management
- Weekly opening hours with per-team overrides and closed-day exceptions
- Unavailable time blocks
- Owner booking register with appointment management and cancellation
- Public customer booking form with live availability and no customer account requirement
- Customer and business booking emails, paid-booking confirmation and cancellation/reschedule notices through Resend
- Token-protected customer portal to view, reschedule or cancel appointments without creating an account
- Stripe Checkout for full payment or configurable deposits, with signed webhooks, refund-status synchronization and a payment ledger
- Automatic 24-hour and 2-hour email reminders through Supabase Cron, pg_net and Resend
- Google Calendar connection using server-side OAuth with encrypted refresh-token storage
- Confirmed BOOKLY appointments are created/updated in the connected primary Google Calendar; cancellations remove the corresponding BOOKLY event
- Existing Google Calendar busy periods are checked both in public slot display and server-side booking validation
- Google Calendar sync queue with retries, processed by Supabase Cron; BOOKLY remains the source of truth for appointment status
- Server-side validation of services, team member, schedule and overlapping bookings; payment-free slots are confirmed automatically, while payment-required slots are held until Stripe confirms payment
- PostgreSQL Row Level Security and business-scoped relationships
- Request throttling for public booking submissions
- Responsive desktop and mobile layouts
- Customer directory with searchable name/email/phone, booking history and CSV export
- Booking register and customer CSV exports for operational reporting
- Appointment lifecycle management: confirmed, completed, cancelled and no-show
- Overview KPIs for today's appointments and confirmed/completed booking value

## Requirements
- A dedicated Supabase project for this BOOKLY PRO installation
- Optional: a Google Cloud project with the Google Calendar API enabled and a Web OAuth client (only if the buyer enables Google Calendar sync)
- A static HTTPS host
- Supabase project URL and publishable key
- Supabase Auth email delivery configured for production sign-up and password recovery
- Optional: a Resend account and verified sender domain for booking notifications
- Optional: a Stripe account and API/webhook secrets when full payments or deposits are enabled
- Optional: Supabase pg_cron, pg_net and Vault when automatic reminders or Google Calendar queue processing are enabled
- A modern browser

## Installation
1. Create a dedicated Supabase project. Do not install BOOKLY PRO into a project used by another application.
2. Open the SQL Editor and run `database/schema.sql`.
3. Run the migrations in order after the base schema: `database/migrations/2026-12-20-bookly-0.6.0.sql`, `database/migrations/2026-12-20-bookly-0.7.0-google-calendar.sql`, `database/migrations/2026-12-20-bookly-0.7.1-vault-cron-auth.sql` and `database/migrations/2026-12-20-bookly-0.7.2-google-token-privacy.sql`. In Supabase Dashboard > API Settings, add `bookly_pro` to the Exposed schemas.
4. In Supabase Auth URL Configuration, set the Site URL and allowed redirect URLs to your hosted domain.
5. Configure production SMTP/email delivery for owner sign-up and password recovery. Booking notifications use Resend separately; create a Resend API key and verify a sender domain.
6. Copy `config.example.js` to `config.js`.
7. Set the project URL and publishable key in `config.js`. Never place a service-role or secret key in browser code.
8. Deploy `bookly-public-catalog`, `bookly-public-booking`, `bookly-customer-manage`, `bookly-payment-create`, `bookly-stripe-webhook` and `bookly-send-reminders` with JWT verification disabled (each public endpoint enforces its own token/signature checks; scheduled workers validate against Vault). Deploy `bookly-appointment-status-email` with JWT verification enabled. Deploy `bookly-google-calendar` and `bookly-google-sync` with JWT verification disabled; the first validates the signed-in owner itself and the second validates its bearer token against the restricted Vault-backed RPC.
9. Upload the contents of the `bookly` folder to your HTTPS host.
10. Open `admin.html`, create an owner account, complete the business profile, add at least one service and team member, and configure weekly opening hours.
11. Configure only the integrations you intend to use in Supabase Edge Function Secrets: for appointment emails, set `RESEND_API_KEY`, `BOOKLY_EMAIL_FROM`, optional `BOOKLY_EMAIL_REPLY_TO` and `BOOKLY_PUBLIC_URL`; for online payments, set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`; for Google Calendar, set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and a base64-encoded random 32-byte `GOOGLE_TOKEN_ENCRYPTION_KEY`. The scheduling SQL generates its cron bearer token inside Vault; no cron secret needs to be added to Edge Function Secrets. Google Calendar, Stripe and Resend are optional integrations. Never put secrets in `config.js` or frontend code.
12. In Stripe Dashboard, add a webhook endpoint at `https://YOUR_PROJECT_REF.supabase.co/functions/v1/bookly-stripe-webhook` for `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and `charge.refunded`; copy its signing secret to `STRIPE_WEBHOOK_SECRET`.
13. In Settings → Business profile, set the public website base URL, payment policy (none/full/deposit), deposit percentage and customer change deadline.
14. Enable `pg_cron`, `pg_net` and Vault in the dedicated Supabase project. Edit `database/scheduling.sql` with the project URL and publishable key, then run it once in SQL Editor. It generates a random cron token in Vault and schedules both workers; no cron Edge Function secret is required.
15. Share the public URL `booking.html?business=YOUR-BUSINESS-SLUG` with customers.

## Google Calendar setup

Google Calendar is optional and requires a Google Cloud project controlled by the buyer.

1. Enable the Google Calendar API and configure the OAuth consent screen.
2. Create a Web OAuth client and add `https://YOUR_PROJECT_REF.supabase.co/functions/v1/bookly-google-calendar` as its authorized redirect URI.
3. Add `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and a unique base64-encoded 32-byte `GOOGLE_TOKEN_ENCRYPTION_KEY` to Supabase Edge Function Secrets. Set `BOOKLY_PUBLIC_URL` to the public base URL including the `bookly` folder for production hosting.
4. Apply migrations 0.7.0, 0.7.1 and 0.7.2, deploy both Google functions and run `database/scheduling.sql` once after replacing the project URL and publishable key. The scheduling SQL generates the cron bearer token in Vault; no cron secret is required in Edge Function Secrets.
5. In BOOKLY Settings → Google Calendar, select Connect Google Calendar and authorize the primary calendar.

## Edge Function deployment
From a terminal with the Supabase CLI installed and linked to the dedicated project:

```bash
supabase functions deploy bookly-public-catalog --no-verify-jwt
supabase functions deploy bookly-public-booking --no-verify-jwt
supabase functions deploy bookly-customer-manage --no-verify-jwt
supabase functions deploy bookly-payment-create --no-verify-jwt
supabase functions deploy bookly-stripe-webhook --no-verify-jwt
supabase functions deploy bookly-send-reminders --no-verify-jwt
supabase functions deploy bookly-appointment-status-email
supabase functions deploy bookly-google-calendar --no-verify-jwt
supabase functions deploy bookly-google-sync --no-verify-jwt
```

The functions require the built-in server-side `SUPABASE_URL` and server-side service key. Payment endpoints additionally require Stripe secrets; email endpoints require Resend secrets; the reminder and Google sync workers validate their cron token against the Vault-backed `bookly_pro.verify_cron_secret` RPC. Never expose the service-role key in `config.js`, HTML, JavaScript, GitHub Pages or screenshots.

## Security model
- Browser code uses only the Supabase publishable key.
- Owner data is protected by RLS policies scoped to the authenticated owner.
- Public visitors do not receive direct access to customer or appointment tables.
- Customer management links use high-entropy random tokens; only SHA-256 token hashes are stored in the database.
- Stripe webhook requests are authenticated with the Stripe signature and timestamp; checkout amounts and currencies are checked against the stored payment before confirming an appointment.
- Reminder jobs require a separate random cron secret and are queued with retry limits.
- The public catalogue endpoint returns only business display details, active services/team members, opening hours and occupied time ranges.
- The booking endpoint validates the request server-side, automatically saves available slots as confirmed, and the database exclusion constraint prevents overlapping appointments for the same team member.
- Public booking attempts are rate-limited using a hashed network identifier and old attempt records are pruned.
- Never disable RLS or expose the service-role key.

## Production checklist
Before accepting real bookings, configure Auth email delivery, enable leaked-password protection and appropriate password rules, configure backups, privacy information, retention and deletion procedures, monitoring and any anti-bot controls appropriate to the deployment. The seller/buyer must review applicable privacy and consumer law requirements. The package is software source code, not legal advice or a hosted SaaS subscription.

## Demo mode
`index.html` is an interactive front-end demonstration with synthetic sample records stored in local browser storage. It does not create real appointments, send email, take payments or reserve a service provider's time.

## Files
- `index.html` — interactive demo
- `admin.html` — connected owner workspace
- `booking.html` — public booking page
- `customer.html` — token-protected customer appointment portal
- `config.example.js` — safe browser configuration template
- `database/schema.sql` — schema, constraints, grants and RLS policies
- `supabase/functions/bookly-public-catalog/index.ts` — public catalogue and availability endpoint
- `supabase/functions/bookly-public-booking/index.ts` — server-side booking endpoint and booking-request emails
- `supabase/functions/bookly-appointment-status-email/index.ts` — authenticated owner status emails
- `supabase/functions/bookly-customer-manage/index.ts` — token-protected customer portal API
- `supabase/functions/bookly-payment-create/index.ts` — Stripe Checkout session creation
- `supabase/functions/bookly-stripe-webhook/index.ts` — signed Stripe payment events
- `supabase/functions/bookly-send-reminders/index.ts` — scheduled 24-hour and 2-hour reminders
- `supabase/functions/bookly-google-calendar/index.ts` — owner OAuth connection/status/disconnect
- `supabase/functions/bookly-google-sync/index.ts` — queued Google event create/update/delete worker
- `supabase/functions/_shared/google-calendar.ts` — server-side token encryption/refresh and FreeBusy helper
- `database/migrations/2026-12-20-bookly-0.7.0-google-calendar.sql` — Google connection and sync queue schema
- `database/migrations/2026-12-20-bookly-0.7.1-vault-cron-auth.sql` — Vault-backed worker authentication
- `database/migrations/2026-12-20-bookly-0.7.2-google-token-privacy.sql` — prevent browser access to encrypted Google OAuth tokens
- `database/migrations/2026-12-20-bookly-0.7.1-vault-cron-auth.sql` — restricted Vault-backed worker authentication
- `CHANGELOG-0.7.0.md` — version notes and release status
- `MARKETPLACE-LISTING.md` — listing copy and release checklist

## Important exclusions
The current candidate includes Stripe Checkout for full payment or a deposit, token-based customer self-service and scheduled email reminders. It does not include SMS/WhatsApp, importing Google event edits into BOOKLY appointment records, Apple Calendar synchronization, recurring appointments, automatic refund initiation, waitlists or native mobile apps. Google Calendar uses the primary calendar only; external events block availability but are not imported as BOOKLY appointments. Stripe live-mode and scheduled email delivery must be tested on a dedicated installation before production use. Do not advertise the excluded capabilities as included.
