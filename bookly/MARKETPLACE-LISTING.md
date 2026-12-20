# BOOKLY PRO — Marketplace Listing Pack

Product name: BOOKLY PRO — Appointment & Booking Management System
Suggested launch price: USD 29 (indicative only; confirm platform currency, taxes and licensing before publishing)
Product type: Original web application source code
Release candidate: 0.7.1-rc1
Demo: https://giupe-lab.github.io/Mysite/bookly/
Owner workspace preview: https://giupe-lab.github.io/Mysite/bookly/admin.html
Public booking demo (sample data): https://giupe-lab.github.io/Mysite/bookly/booking.html?business=bookly-pro-demo
Public booking page template: https://giupe-lab.github.io/Mysite/bookly/booking.html?business=YOUR-BUSINESS-SLUG

## Short description (Codester — max 130 characters)
Appointment booking web app with business dashboard, service management, weekly hours and secure Supabase backend.

## Full description
BOOKLY PRO is a responsive appointment and booking management web application designed for independent professionals and small businesses. It provides a private business workspace to manage services, prices, opening hours and appointments, together with a public booking page customers can use to reserve an available time slot.

The package includes an owner dashboard powered by Supabase Auth, a PostgreSQL database schema with Row Level Security, a public booking interface, a secure customer self-service portal and server-side Edge Functions. The owner workspace also includes a searchable customer directory, booking history, appointment outcome tracking, CSV exports and optional Google Calendar integration. Confirmed BOOKLY appointments are synchronized to the connected primary Google Calendar; external Google busy periods block availability. Customers can add a confirmed appointment to Google Calendar or download an iCalendar file after booking. Optional Stripe Checkout supports full payment or a configurable deposit before an appointment is confirmed. Customers receive private links to view, reschedule or cancel within the business policy. Supabase Cron can send automatic 24-hour and 2-hour email reminders. Bookings are validated on the server against the business schedule, blocked periods and existing appointments. Available slots are confirmed automatically; a PostgreSQL exclusion constraint prevents overlapping reservations for the same team member, including simultaneous booking attempts.

### Main features
- Owner account registration, email/password sign-in and password recovery with Supabase Auth
- Business profile, public booking slug and timezone settings
- Service catalogue with price, duration and active/inactive status
- Weekly opening hours with team-specific overrides and closed-day exceptions
- Owner booking dashboard and appointment register
- Automatic confirmation of available bookings; owner can manage or cancel appointments
- Public customer booking request form; customers book as guests without creating an account
- Automatic email to customer and business when a booking request is submitted
- Automatic customer email when the owner confirms or cancels an appointment
- Stripe Checkout for full payment or a configurable deposit, with signature-verified webhooks, refund-status synchronization and a payment ledger
- Customer self-service portal with secure high-entropy links to view, reschedule or cancel appointments
- Scheduled 24-hour and 2-hour email reminders with retry handling\n- Optional Google Calendar OAuth connection with encrypted server-side refresh tokens\n- Automatic create/update/delete of BOOKLY appointment events, with a retry queue\n- External Google Calendar busy-time checks in both the booking interface and server-side validation
- Server-side validation of service, opening hours, blocked periods and slot conflicts, plus database-level overlap protection
- Tenant-aware PostgreSQL schema and Row Level Security policies
- Public booking catalogue and server-side booking submission endpoints
- Responsive desktop and mobile interface
- Searchable customer directory with booking history
- Customer and appointment CSV exports
- Appointment lifecycle controls for confirmed, completed, cancelled and no-show statuses
- Source code and setup documentation included

### Requirements
- Supabase project with PostgreSQL, Auth and Edge Functions
- Static web hosting with HTTPS
- Supabase publishable key and project URL
- Resend account, API key and verified sender domain for booking notifications and reminders
- Stripe account, secret API key and webhook signing secret when payments are enabled
- Supabase pg_cron, pg_net and Vault when automatic reminders and Google Calendar sync queue processing are enabled\n- Google Cloud project, Calendar API and Web OAuth credentials when Google Calendar is enabled
- Production Supabase Auth email delivery for owner registration and password recovery
- Modern browser

### What is included
- HTML, CSS and JavaScript source files
- Supabase SQL schema and RLS policies
- Public catalogue and booking Edge Function sources
- Token-protected customer portal and Stripe Checkout Edge Function sources
- Signed Stripe webhook and scheduled reminder worker
- Authenticated appointment status email Edge Function
- 0.6.0 and 0.7.0 database migrations and Vault-backed reminder/Google sync scheduling SQL\n- Google Calendar OAuth and sync Edge Function sources plus shared token encryption helper
- Configuration example
- Installation and deployment guide
- Interactive front-end demo with sample data

### Important notes
This is self-hosted source code, not a hosted subscription service. The buyer supplies and configures their own Supabase and hosting accounts. Booking emails require the buyer to configure Resend secrets (RESEND_API_KEY, BOOKLY_EMAIL_FROM, optional BOOKLY_EMAIL_REPLY_TO) in Supabase Edge Function Secrets. Live delivery must be tested with a verified sender domain before production use. Stripe Checkout for full payments or deposits is included in source, but must be configured and tested with the buyer's own Stripe account and webhook secret. Automatic reminders require the buyer to enable pg_cron, pg_net and Vault and run the supplied scheduling SQL. SMS/WhatsApp, importing Google event edits into BOOKLY appointment records, Apple Calendar synchronization, recurring appointments, automated refunds, waitlists and native mobile apps are not included. Google Calendar uses the primary calendar; external events block availability but are not imported as BOOKLY appointments. Apply the 0.6.0, 0.7.0 and 0.7.1 migrations only to a dedicated BOOKLY Supabase project. Google OAuth credentials, consent-screen configuration and Google API verification (if required for the intended audience) are buyer setup requirements. The source now uses Vault-backed cron authentication and does not require a separate `BOOKLY_CRON_SECRET` Edge Function secret. The integration must be tested on the buyer's own Google Cloud/Supabase configuration before production. The browser-only preview uses sample data; the connected owner workspace and booking backend use the isolated `bookly_pro` schema in the seller's ORVEX ERP Supabase project and contain no customer records. This shared demo backend must not be used for real customer bookings.

## Codester upload metadata
- Prepared cover asset: BOOKLY_PRO_marketplace_cover.jpg (1600×800 promotional artwork; not a product screenshot).
- Prepared icon asset: BOOKLY_PRO_icon.png (400×400).
- Category: Scripts & Code → Web Application Development → JavaScript (or HTML if the category selector requires it)
- Tags: appointment, booking, scheduler, calendar, reservation, supabase, javascript, business, admin-dashboard, web-app
- Screenshot archive: 3–9 genuine screenshots of the working demo/workspace are still required; the cover artwork is not a screenshot.
- Main file: ZIP containing the product folder and README
- Demo URL: https://giupe-lab.github.io/Mysite/bookly/
- Do not include purchase links to other marketplaces inside the Codester demo.

## Gumroad setup
- Product type: Digital product / downloadable source-code ZIP.
- Product name: BOOKLY PRO — Appointment & Booking Management System
- Suggested price: $29
- Content: upload the final ZIP, README and version notes.
- Cover: use the product preview artwork.
- Product summary: use the short description above.
- Product URL slug suggestion: bookly-pro-appointment-booking-system

## SellMyCode setup
- Category: Scripts / Web Templates or Admin Templates (choose the closest available category in the seller workspace)
- Product name and long description: use the full description above.
- Suggested price: $29 Regular; consider a higher Extended tier only if the marketplace supports a clear and enforceable license distinction.
- Upload the complete final ZIP and include the documentation.
- Add the live demo and a changelog.
- New products must be submitted in Workspace for first review; the Author API is for maintaining existing live products, not creating a new listing.

## Release gate — do not publish until all are checked
- [ ] Dedicated buyer/test Supabase project provisioned, base schema plus 0.6.0, 0.7.0 and 0.7.1 migrations applied; never use the shared Trading Journal project for customer data
- [x] Full schema installation script dry-run in a separate scratch schema inside a transaction; rolled back after verifying all objects
- [x] Public catalogue and booking Edge Functions deployed; authenticated status-email function deployed
- [x] Earlier isolated QA tested booking-request and appointment status email flows with a verified Resend test recipient; buyer must configure a verified production sender domain
- [x] Live guest booking POST and customer test-email delivery verified on 2026-12-15; business notification and arbitrary production recipients still require buyer-domain setup
- [ ] Authentication sign-up/sign-in tested on a clean installation
- [ ] Password recovery tested on a clean installation
- [ ] Business profile and opening hours tested on a clean installation
- [x] Public booking request tested end-to-end in an earlier isolated QA environment (see QA-REPORT.md)
- [ ] Fresh public booking POST and customer portal view/reschedule/cancel verified against a dedicated 0.6.0 installation
- [ ] Stripe test-mode Checkout and signed webhook verified end-to-end before enabling live keys
- [ ] Vault-backed reminder and Google sync cron jobs installed; test 24-hour/2-hour email delivery on buyer's Resend configuration\n- [ ] Google OAuth consent screen and credentials configured; OAuth connection and token refresh verified\n- [ ] Google sync cron worker verified for create/update/cancel and retry behavior\n- [ ] External Google busy-time blocking verified in the UI and server-side booking endpoint
- [x] Database overlap constraint tested; overlapping insert rejected (see QA-REPORT.md)
- [x] RLS owner-vs-other-user isolation verified with authenticated role/JWT impersonation in SQL; second real signup account still recommended for clean-install smoke test
- [x] Listing accurately documents email notifications and required Resend configuration
- [x] Buyer installation, owner usage and email setup guides added to the source package
- [x] Final ZIP extracted in a clean folder and inline JavaScript syntax checked (see QA-REPORT.md)
- [ ] Three to nine genuine product screenshots captured
- [x] Product cover (1600×800 JPG) and icon (400×400 PNG) prepared as separate marketplace upload assets
- [ ] All third-party assets and fonts checked for redistribution rights
- [ ] Marketplace account/profile and payout settings confirmed
