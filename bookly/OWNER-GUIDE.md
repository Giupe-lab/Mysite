# BOOKLY PRO — Owner User Guide

This guide explains the day-to-day use of the BOOKLY PRO business workspace.

## 1. Sign in

Open admin.html on your installation. Sign in with the email and password created for the owner account. BOOKLY PRO uses Supabase Auth; it is not Google sign-in.

Use Create account for the first owner account on a fresh installation. Use Forgot password? to reset your password. Password reset email delivery depends on the installation's Supabase Auth email configuration.

## 2. Dashboard

The overview shows upcoming appointments, today's appointments, pending items, active services and the combined value of confirmed and completed bookings. This value is an appointment total, not a payment ledger or proof of money collected.

Use the navigation to open the booking register, payments, services, team members and business profile.

## 3. Business profile

Set the business name, public booking slug, notification email, phone and timezone.

The notification email receives alerts for newly confirmed appointments. Keep it current and make sure the mailbox is monitored.

The public booking slug is part of the customer-facing URL. Use lowercase letters, numbers and hyphens. Avoid changing it after sharing the booking link, because old links will no longer point to the same slug.

Set Public website base URL to the full public folder URL that hosts BOOKLY, for example `https://example.com/bookly`. It is used in customer portal and payment return links.

### Payments

Choose one payment policy:
- **No online payment:** available bookings are confirmed immediately.
- **Require full payment:** customers pay the service price through Stripe Checkout before the appointment is confirmed.
- **Require deposit:** customers pay the configured percentage before confirmation.

The Payments tab lists Stripe-confirmed transactions. Stripe API keys and webhook signing secrets are configured in the Supabase project, never in the browser. Use Stripe test mode first. Refunds are initiated manually in the Stripe Dashboard; signed `charge.refunded` webhooks update the payment ledger as refunded or partially refunded. BOOKLY does not automatically refund cancelled appointments.

Set the customer change deadline in hours. For example, 24 means customers can reschedule or cancel online until 24 hours before the appointment. After that they must contact the business.

### Google Calendar

Open Settings → Google Calendar and choose **Connect Google Calendar**. Authorize the Google account that owns the business calendar. BOOKLY currently connects the account's primary calendar.

- Confirmed appointments are added to Google Calendar; changes to the appointment time update the event.
- Cancelling an appointment, or changing it out of Confirmed status, removes the BOOKLY-created event.
- Existing Google Calendar busy periods are excluded from public availability and checked again when the customer submits a booking.
- Google Calendar edits do not change the BOOKLY appointment record. BOOKLY remains the source of truth.
- Event titles contain the service name; customer names and contact details are not copied into Google Calendar.
- If the connection expires or is revoked, reconnect it from Settings. The installer must configure Google OAuth credentials and the scheduled sync worker first.

## 4. Services

For each service, enter its name, price, duration in minutes and optional description.

New services are active by default. You can enable or disable a service. Disabled services are hidden from the public booking catalogue; existing appointment records remain in the register.

Set realistic durations because BOOKLY uses the service duration when calculating available slots.

## 5. Team members

Add each person who can receive appointments. Name is required; email and phone are optional. Team members can be enabled or disabled.

At least one active team member is required for public booking.

## 6. Weekly opening hours

Set opening and closing times for each weekday. Mark a day as closed when the business is unavailable.

For each open day, closing time must be later than opening time. The public booking page offers start times in 15-minute increments, provided the selected service fits within the opening period and there is no conflict.

The business timezone controls local appointment times. Set it correctly before sharing the booking link.

### Team-specific availability

Under Team-specific availability, select a team member and enable Custom schedule for each weekday that differs from the business default. Enter that person's opening and closing times, or enable Closed to make that weekday unavailable for that person. If Custom schedule is not enabled for a weekday, the business opening hours apply. A team-specific schedule replaces (rather than extends) the business schedule for that weekday. Save the schedule before testing public availability.

## 7. Block time off

Use Block time off to make a period unavailable, for example holidays, breaks or staff absence. Select a team member to block only that person's time, or leave the selection empty to block the period for the whole business.

The end time must be later than the start time. A blocked period is excluded from public availability.

## 8. Booking register and appointment requests

Customers book from the public booking page without creating an account. When a slot passes server-side validation and is saved successfully, it is automatically confirmed. The database prevents overlapping appointments for the same team member.

In Booking register, review the customer, service, team member and appointment time. Depending on the current status, you can confirm a pending request, complete an appointment, mark a no-show or cancel an active appointment.

- **Confirmed:** the slot was validated and reserved automatically, or a pending request was accepted by the owner.
- **Completed:** the appointment took place.
- **No-show:** the customer did not attend.
- **Cancelled:** no longer active; the time can become available again.
- **Pending:** reserved for workflows that require manual review; the current public booking flow confirms valid bookings automatically.

## 9. Customer directory and exports

Open Customers to search customer records by name, email or phone. The directory shows booking counts and the most recent appointment recorded for each customer. Use Export CSV to download customer details and booking counts. The Booking register also has an Export CSV action for appointment records. Store and handle exported personal data securely and follow your privacy and retention obligations.

## 10. Customer-facing booking page

The public URL follows this format:

    https://YOUR-HOST/bookly/booking.html?business=YOUR-BUSINESS-SLUG

Customers choose an active service, an active team member, a date and an available time. They provide their name and email; phone and notes are optional.

Share the public URL only after checking services, staff and opening hours.

## 11. Customer self-service

After booking, customers receive a private link to view the appointment, reschedule to an available slot or cancel it within the business's change deadline. No customer account is required. The link is a private credential: do not forward it to anyone else. Customers can complete an outstanding payment from the same page.

## 12. Email notifications

BOOKLY sends booking and payment confirmation emails, business alerts, reschedule/cancellation notices and scheduled reminders. The automated reminder worker sends a 24-hour and a 2-hour email before confirmed appointments. Reminder delivery requires the Supabase Cron job to be configured.

Email delivery requires the owner/operator to configure Resend and a verified sender domain in the Supabase project. Owner account verification and password recovery use Supabase Auth email settings instead.

If an email is not delivered, first check the booking register to see whether the appointment was saved. Then check Resend and Supabase function logs. Email failure does not necessarily mean the booking itself failed.

## 13. Payments and refunds

The Payments tab records transactions confirmed by Stripe webhooks. A Checkout redirect alone does not mean payment succeeded; wait for the webhook-confirmed paid status. If a customer cancels after paying, review the transaction in Stripe and process any refund according to the business policy. BOOKLY does not initiate automatic refunds.

## 14. Recommended daily routine

1. Review today's and upcoming appointments.
2. Keep services, prices, durations and staff status current.
3. Update opening hours and blocked periods before holidays or absences.
4. Mark attended appointments as completed and missed appointments as no-show.
5. Monitor the business notification mailbox.
6. Export customer or booking CSV files when needed and store them securely.
7. Periodically review database backups and account access.

## 15. Product limitations

The current candidate includes Google Calendar event synchronization and external busy-time checks, Stripe Checkout for one-time full payments or deposits, a customer self-service portal and scheduled email reminders. It does not import Google event edits into BOOKLY appointments, sync Apple Calendar, or include SMS/WhatsApp, recurring appointments, automated refunds, waitlists or native mobile apps.
