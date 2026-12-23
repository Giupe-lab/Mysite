# Codester listing repair pack — 23 December 2026

This document contains seller-portal edits prepared from the current source packages and public Codester pages. It is not a claim that the Codester listings have already been edited.

## ORVEX ERP — item 78839

**Short description (under 130 characters)**  
Self-hosted ERP source code for CRM, sales, purchasing, inventory, HR and operational finance. Supabase setup required.

**Replace the malformed/empty sections in the public description with:**

### Requirements
- A new, dedicated Supabase project.
- Static HTTPS hosting.
- Basic familiarity with SQL and JavaScript configuration.
- SMTP/email delivery configured in Supabase for account confirmation, invitations and recovery.
- Apply all 38 included SQL migrations in the exact order in `database/migrations/README.md`.

### Installation
1. Download and extract the package.
2. Create a new, dedicated Supabase project.
3. Apply all 38 SQL migrations in the documented order. Stop if any migration fails; do not skip files.
4. Configure the Supabase Project URL and publishable key in `app.js`.
5. Configure authentication URLs and production email delivery.
6. Deploy the frontend to HTTPS hosting.
7. Register the owner, create a workspace and complete the included QA checklist before entering real data.

### Important scope
ORVEX is self-hosted source code, not a hosted subscription. The buyer supplies hosting and Supabase. Finance features are operational records and payment tracking, not certified accounting software. Italian SDI/XML e-invoicing, statutory accounting/tax compliance, Stripe/subscription billing and payroll are not included. The current release still requires full buyer-side end-to-end, security, backup/restore and legal/GDPR validation before unrestricted production onboarding.

**FAQ**
1. **Is ORVEX hosted for me?** No. It is a self-hosted source-code package. You deploy the frontend and create your own Supabase project.
2. **Can I use my existing Supabase database?** No. The 38 migrations are intended for a new, empty, dedicated project. Do not apply them to an existing application database.
3. **Does ORVEX include Italian electronic invoicing or certified accounting?** No. Finance and invoice screens provide operational records and payment tracking only; SDI/XML and certified statutory accounting are not included.
4. **Can I use it immediately with real company data?** Complete the installation and QA checklist, configure email and operational controls, and carry out your own security/legal review first. The current source is not certified for unrestricted production onboarding.

## KLYRO CRM — item 79054

**Short description (under 130 characters)**  
Self-hosted JavaScript CRM with Supabase sync, contacts, sales pipeline and follow-up tasks. Buyer-hosted setup required.

**Recommended title clarification (optional):**  
KLYRO CRM — Self-Hosted JavaScript CRM with Supabase Sync

**FAQ**
1. **Is KLYRO a hosted SaaS subscription?** No. It is self-hosted source code. You control the hosting and Supabase project.
2. **What is required to install it?** A Supabase project, HTTPS static hosting, the included SQL migration, and your own Project URL and publishable key in `app.js`.
3. **Where is my CRM data stored?** In your own Supabase project. NEXORA does not host or access your customer records.
4. **Does it include team invitations or multi-user role management?** No. The current v1.1 release provides a private workspace for each account and does not include team invitations or multi-user role management.

## DocuTide Pro — item 80124

**Short description (under 130 characters)**  
Self-hosted PHP PDF workspace with 31 browser tools, accounts and monthly quotas. PHP 8.1+ and MySQL required.

**Recommended title clarification (optional):**  
DocuTide Pro — Self-Hosted PHP PDF Workspace & 31 Tools

**FAQ**
1. **Is this a hosted SaaS subscription?** No. You receive source code to install on your own PHP/MySQL hosting.
2. **What server requirements are needed?** PHP 8.1+, MySQL 8+ or MariaDB 10.5+, PDO MySQL, JSON, OpenSSL, sessions and HTTPS hosting with the document root set to `public/`.
3. **Are PDF files uploaded to the server?** The 31 document tools process PDF/image content in the visitor's browser. The PHP application handles accounts, sessions and usage records.
4. **How is Pro access activated after a Codester purchase?** The buyer submits the Codester order reference and purchase email in the app; the administrator manually verifies the order and approves Pro access. There is no automatic Codester payment webhook.
5. **Does it include OCR or Word/Excel conversion?** No. OCR, PDF-to-Office conversion, editing existing PDF text and legally certified e-signatures are not included. The signature tool adds a visual signature image.

## BOOKLY PRO — item 80665

**Short description (under 130 characters)**  
Self-hosted booking system with admin dashboard, staff, services and automatic appointment confirmation. Supabase setup required.

**FAQ**
1. **Is BOOKLY a hosted booking service?** No. It is self-hosted source code. You supply HTTPS hosting and a dedicated Supabase project.
2. **What must I configure?** Apply the supplied SQL schema and migrations, deploy all nine Supabase Edge Functions, configure your own Supabase URL/key and test the installation.
3. **Are appointment emails automatic out of the box?** No. Production email requires your own Resend account, verified sender domain and Supabase Edge Function secrets. Supabase Auth email/SMTP is configured separately.
4. **Are online payments included?** Stripe Checkout source is included for full payments or deposits, but you must configure your own Stripe account, API secret and webhook, then test in Stripe test mode before going live.
5. **Is Google Calendar required?** No. It is optional and requires your own Google Cloud OAuth setup. The integration must be tested with your own credentials and consent configuration.
6. **Can I use the seller's demo backend for real bookings?** No. The public demo uses a development backend. Create a dedicated Supabase project for your own installation.
7. **Is the current release production-certified?** No. The source is a release candidate. The included QA report documents passed source/database checks and remaining buyer-side clean-install, provider and live end-to-end validation.

## Common listing checklist

- Keep the item title, short description, demo URL, screenshots, included ZIP and documentation aligned.
- Upload 3–9 genuine screenshots from the actual working product. Do not use promotional cover artwork as a substitute for application screenshots.
- Use the live demo as a visitor would: verify the main workflow, not only that the URL opens.
- Keep requirements and external services visible before the buyer purchases.
- Add the FAQs above in the Codester FAQ section.
- Do not claim production certification, automatic payment activation, guaranteed uptime or provider integrations that have not been tested on a clean buyer-owned installation.
- Reply to buyer questions through Codester support.

## Current issues verified from public pages

- ORVEX public description has empty/malformed Requirements, Instructions and Installation headings; it also exposes the 38-migration setup as a significant buyer hurdle.
- All four items currently show zero reviews and zero FAQs.
- KLYRO's title says “Cloud CRM” while the product is self-hosted; the description does explain that buyers create their own Supabase project.
- DocuTide's title says “SaaS” although its description correctly says self-hosted. This can create an expectation mismatch.
- BOOKLY's public description is much shorter than the actual source scope and does not explain the optional Stripe and Google Calendar setup. Do not add these integrations as guaranteed out-of-box services; describe them as buyer-configured optional integrations.
