# BOOKLY PRO — Marketplace Listing Pack

Product name: BOOKLY PRO — Appointment & Booking Management System
Suggested launch price: USD 29 (indicative only; confirm platform currency, taxes and licensing before publishing)
Product type: Original web application source code
Demo: https://giupe-lab.github.io/Mysite/bookly/
Owner workspace preview: https://giupe-lab.github.io/Mysite/bookly/admin.html
Public booking page template: https://giupe-lab.github.io/Mysite/bookly/booking.html?business=YOUR-BUSINESS-SLUG

## Short description (Codester — max 130 characters)
Appointment booking web app with business dashboard, service management, weekly hours and secure Supabase backend.

## Full description
BOOKLY PRO is a responsive appointment and booking management web application designed for independent professionals and small businesses. It provides a private business workspace to manage services, prices, opening hours and incoming appointment requests, together with a public booking page customers can use to request a time slot.

The package includes an owner dashboard powered by Supabase Auth, a PostgreSQL database schema with Row Level Security, a public booking interface and a server-side Edge Function. Booking requests are validated on the server against the business schedule and existing pending or confirmed appointments to prevent overlapping reservations.

### Main features
- Owner account registration, email/password sign-in and password recovery with Supabase Auth
- Business profile, public booking slug and timezone settings
- Service catalogue with price, duration and active/inactive status
- Weekly business hours configuration
- Owner booking dashboard and appointment register
- Confirm and cancel booking requests
- Public customer booking request form; customers book as guests without creating an account
- Automatic email to customer and business when a booking request is submitted
- Automatic customer email when the owner confirms or cancels an appointment
- Server-side validation of service, opening hours and slot conflicts
- Tenant-aware PostgreSQL schema and Row Level Security policies
- Public booking catalogue and server-side booking submission endpoints
- Responsive desktop and mobile interface
- Source code and setup documentation included

### Requirements
- Supabase project with PostgreSQL, Auth and Edge Functions
- Static web hosting with HTTPS
- Supabase publishable key and project URL
- Resend account, API key and verified sender domain for booking notifications
- Production Supabase Auth email delivery for owner registration and password recovery
- Modern browser

### What is included
- HTML, CSS and JavaScript source files
- Supabase SQL schema and RLS policies
- Public catalogue and booking Edge Function sources
- Authenticated appointment status email Edge Function
- Configuration example
- Installation and deployment guide
- Interactive front-end demo with sample data

### Important notes
This is self-hosted source code, not a hosted subscription service. The buyer supplies and configures their own Supabase and hosting accounts. Booking emails require the buyer to configure Resend secrets (`RESEND_API_KEY`, `BOOKLY_EMAIL_FROM`, optional `BOOKLY_EMAIL_REPLY_TO`) in Supabase Edge Function Secrets. Live delivery must be tested with a verified sender domain before production use. Payment processing, SMS, Google Calendar synchronization, recurring appointments and native mobile apps are not included. The included demo uses sample data in browser storage and must not be used for real customer bookings.

## Codester upload metadata
- Prepared cover asset: `BOOKLY_PRO_marketplace_cover.jpg` (1600×800).
- Prepared icon asset: `BOOKLY_PRO_icon.png` (400×400).
- Category: Scripts & Code → Web Application Development → JavaScript (or HTML if the category selector requires it)
- Tags: appointment, booking, scheduler, calendar, reservation, supabase, javascript, business, admin-dashboard, web-app
- Preview image: prepare 1600×800 JPG/PNG (Codester guide lists 800×400; 2× export gives a crisp asset)
- Icon: 400×400 JPG/PNG (guide lists 200×200; use 2× export)
- Screenshot archive: 3–9 genuine cropped screenshots of the working demo/workspace; do not use fabricated product screens
- Main file: ZIP containing the product folder and README
- Demo URL: https://giupe-lab.github.io/Mysite/bookly/
- Do not include purchase links to other marketplaces inside the Codester demo.

## Gumroad setup
- Product type: Digital product / downloadable source-code ZIP. Gumroad also supports browser apps, but this package depends on the buyer's Supabase configuration, so the ZIP is the primary deliverable.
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
- [ ] Dedicated Supabase project provisioned and schema applied (never use the shared Trading Journal project for customer data)
- [x] Full schema installation script dry-run in a separate scratch schema inside a transaction; rolled back after verifying all objects
- [x] Public catalogue and booking Edge Functions deployed; authenticated status-email function deployed
- [x] Booking-request and appointment status email flows tested end-to-end with the verified Resend test recipient; buyer must configure a verified production sender domain
- [ ] Authentication sign-up/sign-in tested
- [ ] Business profile and opening hours tested
- [x] Public booking request tested end-to-end (temporary QA business; see QA-REPORT.md)
- [x] Database overlap constraint tested; overlapping insert rejected (see QA-REPORT.md)
- [x] RLS owner-vs-other-user isolation verified with authenticated role/JWT impersonation in SQL; second real signup account still recommended for clean-install smoke test
- [x] Listing accurately documents email notifications and the required Resend configuration
- [x] Final ZIP extracted in a clean folder and inline JavaScript syntax checked (see QA-REPORT.md)
- [ ] Three to nine real screenshots captured
- [x] Product cover (1600×800 JPG) and icon (400×400 PNG) prepared as separate marketplace upload assets.
- [ ] All third-party assets and fonts checked for redistribution rights
- [ ] Marketplace account/profile and payout settings confirmed
