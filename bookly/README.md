# BOOKLY PRO — Appointment & Booking Management System

BOOKLY PRO is a responsive, self-hosted appointment booking application for independent professionals and small businesses.

## Release status
- Candidate: 0.6.0-rc1
- The 0.6.0 source adds Stripe Checkout, a token-based customer portal and scheduled email reminders. Apply the 0.6.0 migration only to a dedicated BOOKLY project; the shared demo project has intentionally not been migrated or had Stripe credentials added. A live guest booking and customer confirmation email were user-tested on 2026-12-15. Clean-install authentication and production email delivery to arbitrary recipients still require buyer-side validation. See `QA-REPORT.md`.
- The distributable ZIP excludes the live `config.js` and includes the base schema, 0.6.0 migration, scheduling SQL, seven production Edge Functions, customer portal, configuration template and setup documentation.
- Candidate validation includes prior owner-vs-other-user RLS checks, source-level syntax checks and deployment configuration review. Stripe live-mode payments, real email reminders and the 0.6.0 customer portal still require a dedicated buyer/test project and provider credentials.
- This is still a release candidate, not yet an approved commercial release; see the remaining release gates.
- Buyer-facing installation, owner and email guides are included in this package. The live guest booking and customer test-email path passed on 2026-12-15; clean-install Auth checks, genuine marketplace screenshots and production sender-domain setup remain outstanding. Complete the release checklist in `MARKETPLACE-LISTING.md` before submitting it to a marketplace.

## Documentation
- `INSTALLATION-GUIDE.md` — buyer installation, Supabase setup, hosting and Edge Function deployment.
- `OWNER-GUIDE.md` — daily use of the business workspace.
- `EMAIL-SETUP.md` — Supabase Auth email and Resend production configuration.
- `QA-REPORT.md` — verification history and known release limitations.
- `MARKETPLACE-LISTING.md` — marketplace copy and submission checklist.

## Live preview
- Interactive demo: https://giupe-lab.github.io/Mysite/bookly/
- Owner workspace preview: https://giupe-lab.github.io/Mysite/bookly/admin.html
- Public booking demo (sample data): https://giupe-lab.github.io/Mysite/bookly/booking.html?business=bookly-pro-demo
- Public booking page template: https://giupe-lab.github.io/Mysite/bookly/booking.html?business=YOUR-BUSINESS-SLUG

The interactive demo uses sample records in the visitor's browser. The connected workspace and public booking page require a separately configured Supabase project. Never use the sample demo or a shared development project for real customer data.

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
- A static HTTPS host
- Supabase project URL and publishable key
- Supabase Auth email delivery configured for production sign-up, plus a Resend account and verified sender domain for booking notifications
- A Stripe account and API/webhook secrets when full payments or deposits are enabled
- Supabase pg_cron, pg_net and Vault when automatic reminders are enabled
- A modern browser

## Installation
1. Create a dedicated Supabase project. Do not install BOOKLY PRO into a project used by another application.
2. Open the SQL Editor and run `database/schema.sql`.
3. Run `database/migrations/2026-12-20-bookly-0.6.0.sql` after the base schema. In Supabase Dashboard > API Settings, add `bookly_pro` to the Exposed schemas.
4. In Supabase Auth URL Configuration, set the Site URL and allowed redirect URLs to your hosted domain.
5. Configure production SMTP/email delivery for owner sign-up and password recovery. Booking notifications use Resend separately; create a Resend API key and verify a sender domain.
6. Copy `config.example.js` to `config.js`.
7. Set the project URL and publishable key in `config.js`. Never place a service-role or secret key in browser code.
8. Deploy `bookly-public-catalog`, `bookly-public-booking`, `bookly-customer-manage`, `bookly-payment-create`, `bookly-stripe-webhook` and `bookly-send-reminders` with JWT verification disabled (each public endpoint enforces its own token/signature/cron-secret checks). Deploy `bookly-appointment-status-email` with JWT verification enabled.
9. Upload the contents of the `bookly` folder to your HTTPS host.
10. Open `admin.html`, create an owner account, complete the business profile, add at least one service and team member, and configure weekly opening hours.
11. In Supabase Edge Function Secrets, set `RESEND_API_KEY`, `BOOKLY_EMAIL_FROM`, optional `BOOKLY_EMAIL_REPLY_TO`, and `BOOKLY_PUBLIC_URL` (the public base URL including the BOOKLY folder). For Stripe, set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`. Set a long random `BOOKLY_CRON_SECRET` for reminders. Never put secrets in `config.js` or frontend code.
12. In Stripe Dashboard, add a webhook endpoint at `https://YOUR_PROJECT_REF.supabase.co/functions/v1/bookly-stripe-webhook` for `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and `charge.refunded`; copy its signing secret to `STRIPE_WEBHOOK_SECRET`.
13. In Settings → Business profile, set the public website base URL, payment policy (none/full/deposit), deposit percentage and customer change deadline.
14. Enable `pg_cron`, `pg_net` and Vault in the dedicated Supabase project. Edit `database/scheduling.sql` with the project URL, publishable key and same cron secret as `BOOKLY_CRON_SECRET`, then run it once in SQL Editor.
15. Share the public URL `booking.html?business=YOUR-BUSINESS-SLUG` with customers.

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
```

The functions require the built-in server-side `SUPABASE_URL` and server-side service key. Payment endpoints additionally require Stripe secrets; email endpoints require Resend secrets; the reminder worker requires `BOOKLY_CRON_SECRET`. Never expose the service-role key in `config.js`, HTML, JavaScript, GitHub Pages or screenshots.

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
- `MARKETPLACE-LISTING.md` — listing copy and release checklist

## Important exclusions
The current candidate includes Stripe Checkout for full payment or a deposit, token-based customer self-service and scheduled email reminders. It does not include SMS/WhatsApp, two-way Google/Apple calendar synchronization, recurring appointments, automatic refund initiation, waitlists or native mobile apps. Stripe live-mode and scheduled email delivery must be tested on a dedicated installation before production use. Do not advertise the excluded capabilities as included.
