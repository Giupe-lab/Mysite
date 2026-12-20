# BOOKLY PRO — Appointment & Booking Management System

BOOKLY PRO is a responsive, self-hosted appointment booking application for independent professionals and small businesses.

## Release status
- Candidate: 0.5.0-rc1
- The public catalogue and browser rendering have been verified against the connected demo; database overlap protection and owner-scope RLS checks pass. A live guest booking and customer confirmation email were user-tested on 2026-12-15. Clean-install authentication and production email delivery to arbitrary recipients still require buyer-side validation. See `QA-REPORT.md`.
- The distributable ZIP excludes the live `config.js` and includes the database schema, all three production Edge Functions, configuration template and setup documentation.
- Candidate validation includes owner-vs-other-user RLS impersonation, a transactional scratch-schema installation test, inline script syntax checks and escaping of API-provided names in booking selectors.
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
- Transactional customer confirmation email and business alert after automatic booking confirmation, plus customer cancellation email (Resend)
- Server-side validation of services, team member, schedule and overlapping bookings; available slots are confirmed automatically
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
- A modern browser

## Installation
1. Create a dedicated Supabase project. Do not install BOOKLY PRO into a project used by another application.
2. Open the SQL Editor and run `database/schema.sql`.
3. In Supabase Dashboard > API Settings, add `bookly_pro` to the Exposed schemas.
4. In Supabase Auth URL Configuration, set the Site URL and allowed redirect URLs to your hosted domain.
5. Configure production SMTP/email delivery for owner sign-up and password recovery. Booking notifications use Resend separately; create a Resend API key and verify a sender domain.
6. Copy `config.example.js` to `config.js`.
7. Set the project URL and publishable key in `config.js`. Never place a service-role or secret key in browser code.
8. Deploy `bookly-public-catalog` and `bookly-public-booking` with JWT verification disabled. Deploy `bookly-appointment-status-email` with JWT verification enabled; it checks the signed-in owner against the appointment's business.
9. Upload the contents of the `bookly` folder to your HTTPS host.
10. Open `admin.html`, create an owner account, complete the business profile, add at least one service and team member, and configure weekly opening hours.
11. In Supabase Edge Function Secrets, set `RESEND_API_KEY`, `BOOKLY_EMAIL_FROM` (a sender address on your verified domain), and optionally `BOOKLY_EMAIL_REPLY_TO`. Do not put these values in `config.js` or frontend code.
12. Share the public URL `booking.html?business=YOUR-BUSINESS-SLUG` with customers.

## Edge Function deployment
From a terminal with the Supabase CLI installed and linked to the dedicated project:

```bash
supabase functions deploy bookly-public-catalog --no-verify-jwt
supabase functions deploy bookly-public-booking --no-verify-jwt
supabase functions deploy bookly-appointment-status-email
```

The functions require the built-in server-side `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` environment values. Never expose the service-role key in `config.js`, HTML, JavaScript, GitHub Pages or screenshots.

## Security model
- Browser code uses only the Supabase publishable key.
- Owner data is protected by RLS policies scoped to the authenticated owner.
- Public visitors do not receive direct access to customer or appointment tables.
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
- `config.example.js` — safe browser configuration template
- `database/schema.sql` — schema, constraints, grants and RLS policies
- `supabase/functions/bookly-public-catalog/index.ts` — public catalogue and availability endpoint
- `supabase/functions/bookly-public-booking/index.ts` — server-side booking endpoint and booking-request emails
- `supabase/functions/bookly-appointment-status-email/index.ts` — authenticated customer confirmation/cancellation emails
- `MARKETPLACE-LISTING.md` — listing copy and release checklist

## Important exclusions
The current candidate does not include payment processing, SMS, Google Calendar synchronization, recurring appointments or native mobile apps. Do not advertise these features unless they are implemented and tested in a later release.
