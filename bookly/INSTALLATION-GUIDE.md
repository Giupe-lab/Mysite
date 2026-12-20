# BOOKLY PRO — Installation & Deployment Guide

Version: 0.7.2-rc1  
Product type: self-hosted web application source code

This guide is for the person who purchases and installs BOOKLY PRO. Each installation must use accounts and infrastructure controlled by that buyer.

## 1. Requirements

Prepare:
- A dedicated Supabase project for this BOOKLY PRO installation (Postgres, Supabase Auth and Edge Functions).
- Static web hosting with HTTPS and a domain/subdomain.
- Access to Supabase project settings and SQL Editor.
- A Supabase project URL and publishable key.
- Optional: a Resend account and a sender domain controlled by the buyer, if appointment emails and reminders are wanted.
- A modern browser.

Do not install BOOKLY PRO into a Supabase project containing unrelated applications or customer data. Do not use the seller's demo/development project for real bookings.

## 2. Create and prepare Supabase

1. Create a new Supabase project and save its project reference.
2. Wait until the project is ready.
3. Open SQL Editor.
4. Open the supplied file database/schema.sql, copy its complete contents and run it once.
5. Confirm the script completes without errors. It creates the bookly_pro schema, application tables, indexes, Row Level Security policies and appointment-overlap constraint.
6. Run migrations in this order: `database/migrations/2026-12-20-bookly-0.6.0.sql`, `database/migrations/2026-12-20-bookly-0.7.0-google-calendar.sql`, then `database/migrations/2026-12-20-bookly-0.7.1-vault-cron-auth.sql` and `database/migrations/2026-12-20-bookly-0.7.2-google-token-privacy.sql`.
7. Open Project Settings → API and add bookly_pro to Exposed schemas.
8. Do not grant public/anonymous direct access to application tables. The supplied SQL grants the required permissions to authenticated owners and the service role; public booking endpoints use server-side functions.
9. In Authentication → URL Configuration, set the Site URL to the final HTTPS URL of the BOOKLY installation. Add the exact installation URL/path to allowed redirect URLs.

### Owner account email

Supabase Auth sends account verification and password-recovery messages. Configure production email delivery/SMTP in Supabase Auth settings before inviting real owners. This is separate from Resend, which sends appointment notifications.

Use an email provider and sender address you control. Review Auth email templates and redirect URLs, then test sign-up, sign-in and password recovery.

## 3. Configure the browser application

1. Upload the contents of the supplied bookly application folder to the HTTPS host, preserving the folder structure.
2. In the uploaded application folder, copy config.example.js and name the copy config.js.
3. Edit config.js and replace the example values with the buyer's own Supabase project URL and publishable key:

    window.BOOKLY_CONFIG = {
      supabaseUrl: "https://YOUR_PROJECT_REF.supabase.co",
      supabasePublishableKey: "sb_publishable_YOUR_KEY"
    };

4. Save the file and open admin.html over HTTPS.

**Security:** only the publishable key belongs in config.js. Never put a Supabase secret key, service-role key, Resend API key, password or other server secret in HTML, JavaScript, GitHub Pages or any browser-accessible file.

## 4. Deploy the nine Supabase Edge Functions

The source files are included under supabase/functions/ in the package.

Using a terminal:

1. Install the current Supabase CLI and sign in:

    supabase login

2. From the extracted BOOKLY PRO package directory, link the CLI to the buyer's project:

    supabase link --project-ref YOUR_PROJECT_REF

3. Deploy the public catalogue, public booking, customer-management, payment-creation, Stripe webhook and reminder endpoints with JWT verification disabled. Each validates its own customer token, Stripe signature or cron secret:

    supabase functions deploy bookly-public-catalog --no-verify-jwt
    supabase functions deploy bookly-public-booking --no-verify-jwt
    supabase functions deploy bookly-customer-manage --no-verify-jwt
    supabase functions deploy bookly-payment-create --no-verify-jwt
    supabase functions deploy bookly-stripe-webhook --no-verify-jwt
    supabase functions deploy bookly-send-reminders --no-verify-jwt

4. Deploy the appointment status email endpoint with default JWT verification enabled. It is called by the authenticated owner workspace:

    supabase functions deploy bookly-appointment-status-email

5. Deploy Google Calendar OAuth and sync endpoints with JWT verification disabled. The OAuth endpoint validates the signed-in owner; the sync worker validates its bearer token through the restricted Vault-backed RPC:

    supabase functions deploy bookly-google-calendar --no-verify-jwt
    supabase functions deploy bookly-google-sync --no-verify-jwt

6. In Supabase Dashboard → Edge Functions, confirm all nine functions are deployed and active.

The Edge Functions use Supabase's server-provided project environment and server-side privileged key. Do not copy that key into frontend configuration.

## 5. Configure appointment email notifications (Resend)

Appointment emails are optional. If enabled, they are sent by the Supabase Edge Functions through the buyer's own Resend account. Core booking and appointment management continue to work without Resend; notification delivery must be configured and tested before relying on email.

1. Create or sign in to the buyer's Resend account.
2. Add a domain or subdomain that the buyer controls.
3. Add the DNS records Resend provides (typically SPF/DKIM) at the domain's DNS host.
4. Wait until Resend reports the domain as verified.
5. Create a Resend API key with email-sending permission and copy it securely.
6. If the buyer wants appointment notifications, in Supabase Dashboard → Edge Functions → Secrets, add:

| Secret name | Value |
|---|---|
| RESEND_API_KEY | The buyer's Resend API key |
| BOOKLY_EMAIL_FROM | A sender on the verified domain, e.g. BOOKLY PRO <bookings@yourdomain.com> |
| BOOKLY_EMAIL_REPLY_TO | Optional reply-to address monitored by the business |

7. Save the secrets. Do not add them to config.js or commit them to source control.
8. In the BOOKLY owner workspace, open Business profile, enter the business notification email and save.
9. Make a test booking using an email address that can receive messages. Check both the customer inbox and business notification inbox. Also test confirming and cancelling a booking.

**Testing mode:** Resend's test sender onboarding@resend.dev is restricted to permitted test recipients (normally the account owner's verified email). It is not a production sender for arbitrary customers. A verified sender domain is required before sending to real customers.

**Two separate email systems:** Supabase Auth email/SMTP handles owner registration and password recovery. Resend handles booking-request notifications and customer appointment status messages. Configuring one does not automatically configure the other.

## 6. Configure Stripe payments

1. Create a Stripe account controlled by the business owner and complete Stripe's business verification.
2. In Stripe Dashboard → Developers → API keys, copy the secret key (use a test key during testing).
3. In Supabase Dashboard → Edge Functions → Secrets, set `STRIPE_SECRET_KEY`.
4. Add a webhook endpoint: `https://YOUR_PROJECT_REF.supabase.co/functions/v1/bookly-stripe-webhook`.
5. Subscribe to `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and `charge.refunded`.
6. Copy the webhook signing secret (`whsec_...`) to Supabase as `STRIPE_WEBHOOK_SECRET`.
7. In BOOKLY Settings → Business profile, choose No online payment, Require full payment or Require deposit; set the deposit percentage and public website base URL.
8. Test a complete checkout using Stripe test mode and test card details. Confirm the webhook marks the payment paid and appointment confirmed before enabling live keys.

BOOKLY does not store card details. Stripe hosts the checkout page. Refunds are initiated manually in Stripe; signed `charge.refunded` webhooks update the payment ledger as refunded or partially refunded. A payment received after an appointment was already cancelled is flagged for owner review.

## 7. Configure automatic email reminders

1. If automatic reminders are wanted, ensure the Resend API key and verified sender are configured as described in the email section.
2. Only if automatic reminders or Google Calendar queue sync are wanted, in Supabase Dashboard → Integrations/Database Extensions, enable `pg_cron`, `pg_net` and Vault.
3. Edit `database/scheduling.sql`: replace the project URL and publishable key placeholders. The script generates a random bearer token inside Vault and installs both scheduled jobs. No `BOOKLY_CRON_SECRET` Edge Function secret is required.
4. Run the scheduling SQL once in SQL Editor.
5. Confirm both `bookly-reminders-every-five-minutes` and `bookly-google-calendar-sync-every-five-minutes` jobs are active in Supabase Cron.
6. Create a test appointment far enough in the future to exercise the reminder queue, then test the worker and email delivery. The worker retries transient failures up to five times.

When configured, the reminder worker sends 24-hour and 2-hour emails. If an appointment is cancelled, pending reminders are cancelled. Rescheduling recalculates future reminder times.

## 8. Configure Google Calendar

Google Calendar is optional and requires a Google Cloud project controlled by the buyer.

1. In Google Cloud Console, create/select a project and enable the Google Calendar API.
2. Configure the OAuth consent screen for the intended audience. While the app is in Testing, add the Google accounts that will test it. Google may require verification before broad external use because Calendar scopes are sensitive.
3. Create an OAuth client ID of type **Web application**.
4. Add this exact Authorized redirect URI, replacing the project reference:
   
       https://YOUR_PROJECT_REF.supabase.co/functions/v1/bookly-google-calendar

5. In Supabase Dashboard → Edge Functions → Secrets, add:
   - `GOOGLE_CLIENT_ID`: the Web OAuth client ID.
   - `GOOGLE_CLIENT_SECRET`: the matching client secret.
   - `GOOGLE_TOKEN_ENCRYPTION_KEY`: a unique base64-encoded random 32-byte key. Generate with `openssl rand -base64 32`. Back it up securely; losing it requires every connected owner to reconnect.
   - `BOOKLY_PUBLIC_URL`: optional; the public base URL including the `bookly` folder. If omitted, the source's demo fallback is used, so production installations should set their own URL.
6. Deploy `bookly-google-calendar` and `bookly-google-sync` if not already deployed.
7. Open BOOKLY Settings → Google Calendar and choose **Connect Google Calendar**. Authorize the Google account. The current version uses the primary calendar.
8. Test creating, rescheduling and cancelling a confirmed booking, plus an external Google event that should block a slot.

BOOKLY adds or updates events for confirmed appointments and removes its corresponding event when an appointment is cancelled or moved out of Confirmed status. External Google busy periods are checked both when displaying availability and when a booking is submitted. Google edits do not change BOOKLY appointment records; BOOKLY remains the source of truth. Event titles do not include customer names or contact details.

## 9. First-time owner setup

1. Open the installed admin.html page over HTTPS.
2. Choose Create account and register with the business owner's email address.
3. Complete any email verification requested by Supabase Auth, then sign in.
4. Open Business profile and set the business name, public booking slug, business notification email, phone (optional) and timezone.
5. Open Services and add at least one service.
6. Open Team members and add at least one active team member.
7. Open Business profile → Weekly opening hours and set the days/times when appointments may be requested.
8. Add unavailable periods under Block time off when needed.
9. Copy the public booking link shown in the workspace and test it in a private/incognito browser window.

## 10. Public booking URL

The public page uses this pattern:

    https://YOUR-HOST/bookly/booking.html?business=YOUR-BUSINESS-SLUG

Replace the example host and slug with the actual installation address and slug saved in the business profile. Share this URL on the business website or with customers.

Customers do not need a BOOKLY account. They select a service, team member, date and available time, then enter their contact details. If payments are disabled, the booking is confirmed immediately. If full payment or a deposit is required, the time is held until Stripe confirms payment. The customer receives a private link to view, reschedule or cancel the appointment.

When online payments are disabled, a valid public booking is **confirmed immediately** after server-side availability and overlap checks. When full payment or a deposit is enabled, the appointment remains **pending payment** until Stripe sends a verified successful webhook. The owner can then manage, complete or cancel confirmed appointments from the workspace.

## 11. Go-live checklist

- [ ] Dedicated Supabase project created for this installation.
- [ ] database/schema.sql executed successfully.
- [ ] bookly_pro added to Exposed schemas.
- [ ] Auth Site URL and allowed redirect URLs set to the production HTTPS address.
- [ ] Production Supabase Auth email delivery configured.
- [ ] Frontend config.js contains only the project URL and publishable key.
- [ ] All nine Edge Functions deployed and active.
- [ ] Google Calendar OAuth credentials, encryption key and redirect URI configured (if Calendar sync is enabled).
- [ ] Google Calendar authorization, event creation/update/cancellation and external busy-time blocking tested (if enabled).
- [ ] 0.6.0, 0.7.0, 0.7.1 and 0.7.2 migrations applied to the dedicated project.
- [ ] Stripe test-mode checkout and signed webhook tested.
- [ ] Stripe live-mode keys and webhook enabled only after test-mode success.
- [ ] pg_cron reminder and Google Calendar sync jobs active and test reminders delivered.
- [ ] Customer portal view, reschedule and cancellation tested.
- [ ] Resend domain verified and email secrets configured.
- [ ] Business profile and notification email saved.
- [ ] At least one service, team member and weekly schedule configured.
- [ ] Owner registration, sign-in and password recovery tested.
- [ ] Public guest booking tested from another browser/device.
- [ ] Customer and business booking-request emails checked.
- [ ] Customer confirmation and cancellation emails checked.
- [ ] Backup, privacy notice, data retention and deletion procedures reviewed.

Do not accept real customer bookings until the buyer has completed the go-live checks.

## 12. Troubleshooting

| Symptom | Checks |
|---|---|
| Admin page says it is not configured | Confirm config.js exists beside the HTML files and contains the correct project URL and publishable key. |
| Owner workspace cannot load data | Confirm bookly_pro is in Exposed schemas, the schema script completed and the owner is signed in. Review Supabase API logs. |
| Sign-up or password recovery email does not arrive | Check Supabase Auth SMTP/provider configuration, spam folder, Auth URL configuration and email templates. |
| Public booking page says it is not configured | Check the URL contains the correct ?business=... slug and frontend configuration is valid. |
| No services or team members appear | Add at least one active service and one active team member. |
| No available times appear | Check opening hours, service duration, selected team member, existing appointments and blocked periods. |
| Booking is saved but email is unavailable | Check Resend domain verification, API key, sender address and Supabase Edge Function logs. A booking can be saved even if an email provider rejects a notification. |
| Resend rejects recipients | A test sender is restricted. Verify a domain in Resend and use a sender address on that domain. |
| Owner cannot access another business | This is expected: owner data is isolated by Row Level Security. |

## 13. Backups, privacy and maintenance

The buyer is responsible for customer communications, lawful basis, privacy notices, retention periods, deletion requests, backups and access to their Supabase and hosting accounts.

Before updates, take a database backup and a copy of deployed application files. Test updates on staging when possible. Keep Supabase and hosting credentials private and restrict dashboard access to trusted administrators.

BOOKLY PRO is self-hosted source code. It does not include managed hosting, a managed database, an email-provider service, legal advice or ongoing maintenance.
