# BOOKLY PRO — Appointment & Booking Management System

BOOKLY PRO is a responsive, self-hostable appointment booking application for independent professionals and small businesses.

## Release
- Package version: 1.0.0 (source alignment in progress; complete end-to-end acceptance testing before marketplace publication).

## Live preview
- Demo: https://giupe-lab.github.io/Mysite/bookly/
- Owner workspace preview: https://giupe-lab.github.io/Mysite/bookly/admin.html
- Public booking page template: https://giupe-lab.github.io/Mysite/bookly/booking.html?business=YOUR-BUSINESS-SLUG

The public preview is hosted as a static GitHub Pages site. To enable the connected workspace, deploy your own Supabase project and configure `config.js`. Never use the demo with real customer data.

## Features
- Owner sign-up and sign-in using Supabase Auth
- Business workspace and public booking slug
- Service catalogue with pricing, duration and active/inactive status
- Weekly opening hours and timezone setting
- Owner booking register, pending/confirmed/cancelled statuses
- Public booking request form
- Server-side booking validation against service, opening hours and existing bookings
- Per-business tenant ownership enforced with PostgreSQL Row Level Security
- Optional transactional email through Resend
- Responsive desktop and mobile layouts

## Requirements
- A Supabase project (PostgreSQL + Auth + Edge Functions)
- A static web host with HTTPS
- Optional Resend account and a verified sender domain for transactional email

## Installation
1. Create a dedicated Supabase project for this BOOKLY PRO installation.
2. Open the SQL Editor and run `database/schema.sql`.
3. Configure the Supabase Auth site URL and allowed redirect URLs for your hosted domain.
4. Enable email confirmation and configure a production SMTP provider before accepting real users.
5. Copy `config.example.js` to `config.js`.
6. Add your Supabase project URL and publishable key to `config.js`. The publishable key is intended for browser use; never paste a service-role or secret key into this file.
7. In Supabase Dashboard > API Settings, add `bookly_pro` to the Exposed schemas. Ensure the SQL grants in `database/schema.sql` have been applied.
8. Deploy both `supabase/functions/bookly-public-catalog` and `supabase/functions/bookly-public-booking` with JWT verification disabled for these public endpoints. Both functions use the server-side service role secret. Keep that secret only in Supabase Function Secrets; never put it in `config.js`.
8. Optionally set `RESEND_API_KEY` and `BOOKLY_MAIL_FROM` Edge Function secrets for transactional booking emails. Verify the sender domain with Resend first.
9. Upload the contents of this folder to your HTTPS host.
10. Open `admin.html`, create an owner account, set business details and opening hours, then add services. Share the generated `booking.html?business=your-slug` URL with customers.

## Edge Function deployment
Using Supabase CLI from a project linked to your Supabase project:
```bash
supabase functions deploy bookly-public-booking --no-verify-jwt
supabase secrets set RESEND_API_KEY=your_resend_key BOOKLY_MAIL_FROM="BOOKLY PRO <bookings@yourdomain.com>"
```
The SQL function `public.create_public_booking` is executable only by `service_role`; the Edge Function is the only intended public entry point. Do not grant anonymous INSERT access to the bookings table.

## Security model
- Browser code uses only the Supabase publishable key.
- The service-role key is used only inside the Edge Function environment.
- RLS restricts businesses, services, opening hours and bookings to their owner; the public booking view exposes only non-sensitive business identity fields.
- Public users can read active services and opening hours but cannot read customer bookings.
- Booking creation is server-side and checks the business schedule and overlapping pending/confirmed bookings while locking the business row.
- Never disable RLS or expose the service-role key.

## Email and production notes
Resend integration is optional. Configure a verified sender domain and secrets to send the request receipt to the customer and a copy to the business contact email. Email delivery should be monitored separately; a booking remains saved even if the email provider is unavailable.

Before production launch, configure SMTP for Supabase Auth, privacy/terms pages, backups, rate limiting or CAPTCHA for public forms, monitoring, and local legal compliance (including GDPR notices, retention and data-subject request handling). Email, CAPTCHA and hosting provider accounts are not included.

## Demo mode
`index.html` is a front-end demonstration with sample records stored in the visitor's browser. It is intentionally separate from the production owner workspace and public booking flow.

## Files
- `index.html` — interactive demo
- `admin.html` — connected owner workspace
- `booking.html` — public booking request page
- `config.example.js` — safe client configuration template
- `database/schema.sql` — production schema and access policies
- `supabase/functions/bookly-public-catalog/index.ts` — public catalogue and availability endpoint
- `supabase/functions/bookly-public-booking/index.ts` — server-side public booking endpoint
- `MARKETPLACE-LISTING.md` — prepared listing copy and release checklist

## Support
The package is provided as source code. Buyers must supply their own Supabase, hosting and (optional) email provider accounts and configure their environment as described above.
