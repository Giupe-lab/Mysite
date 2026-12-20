# BOOKLY PRO — Email Configuration Guide

BOOKLY PRO uses two independent email systems. Configure both for a complete production installation.

## A. Owner account emails — Supabase Auth

Supabase Auth handles account verification and password recovery for the business owner.

1. Open the buyer's Supabase project.
2. Configure production email delivery/SMTP in Authentication settings.
3. Set the Site URL and allowed redirect URLs to the actual HTTPS installation address.
4. Review the confirmation and password-recovery email templates.
5. Test owner registration, verification and password recovery.

This provider is separate from Resend. Adding a Resend API key to Edge Function Secrets does not configure Supabase Auth SMTP.

## B. Appointment notifications — Resend

Resend handles booking-request and appointment status notifications.

### 1. Verify the sender domain

1. Create a Resend account controlled by the business owner/operator.
2. Add a domain or subdomain controlled by that owner.
3. Copy the DNS records shown by Resend into the domain's DNS management panel.
4. Wait for the domain status to show verified.
5. Create an API key with email-sending permission.

The sender address must belong to the verified domain, for example bookings@example.com.

### 2. Add secrets to Supabase

In Supabase Dashboard, open Edge Functions → Secrets and save:

| Name | Example value |
|---|---|
| RESEND_API_KEY | re_xxxxxxxxx |
| BOOKLY_EMAIL_FROM | BOOKLY PRO <bookings@example.com> |
| BOOKLY_EMAIL_REPLY_TO | hello@example.com (optional) |

Use the buyer's actual account and domain values. Never publish these secrets in browser code, source files, screenshots or a public repository.

Supabase Edge Functions read the secrets at runtime. Saving updated secrets does not require redeploying the functions.

### 3. Set the business notification address

Sign in to BOOKLY PRO, open Business profile, enter the address that should receive new booking alerts, and save the profile.

The Resend sender address (BOOKLY_EMAIL_FROM) is the sending identity. The business profile email is the recipient for new booking notifications. They are not necessarily the same address.

### 4. Test delivery

1. Submit a test booking using a customer email address.
2. Confirm that the customer receives the booking-request email.
3. Confirm that the business notification mailbox receives the new-request alert.
4. Confirm the appointment from the owner workspace and check the customer status email.
5. Cancel a separate test appointment and check the customer cancellation email.
6. Review Resend email logs and Supabase Edge Function logs if any message is missing.

Check spam/junk folders and verify the sender domain and provider logs before changing application code.

## C. Testing mode vs production

Resend's default testing sender, onboarding@resend.dev, is restricted to permitted test recipients, normally the email address verified on the Resend account. A successful test to that address proves the API connection and code path, but it does not prove arbitrary customer addresses can receive email.

For production, verify a domain and use a sender on that domain. Each BOOKLY purchaser must configure their own Resend account, API key and verified sender domain. The software seller does not provide a shared sending account or email service.

## D. What each email does

| Event | Recipient | Provider |
|---|---|---|
| Owner account verification | Business owner | Supabase Auth |
| Owner password recovery | Business owner | Supabase Auth |
| New public booking request | Customer | Resend |
| New public booking alert | Business notification email | Resend |
| Owner confirms appointment | Customer | Resend |
| Owner cancels appointment | Customer | Resend |

## E. Automated appointment reminders

The 0.6.0 reminder worker sends a 24-hour and a 2-hour reminder for confirmed appointments. To activate it:

1. Enable `pg_cron`, `pg_net` and Supabase Vault in the dedicated project.
2. Set a long random `BOOKLY_CRON_SECRET` Edge Function secret.
3. Configure the placeholders in `database/scheduling.sql` and run it once.
4. Confirm the `bookly-reminders-every-five-minutes` job is active.
5. Test a future appointment and inspect the notification queue and Resend logs.

See `INSTALLATION-GUIDE.md` for the complete scheduler setup. Reminder delivery is not active until this database job is installed.

## F. Troubleshooting

- **No owner verification/reset email:** check Supabase Auth SMTP/provider settings, Auth templates, redirect URLs and provider delivery logs.
- **Customer email missing:** check RESEND_API_KEY, BOOKLY_EMAIL_FROM, sender-domain verification and Resend logs.
- **Business alert missing:** check the email saved in BOOKLY's Business profile as well as Resend configuration.
- **Resend returns a recipient restriction:** the project is still using a test sender. Verify a sender domain and update BOOKLY_EMAIL_FROM.
- **Booking saved but notification failed:** check the appointment register first. The booking can remain saved even when the email provider rejects a message.

For security, rotate any API key that has been exposed and update the corresponding Supabase secret.
