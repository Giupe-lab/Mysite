# BOOKLY PRO — Owner User Guide

This guide explains the day-to-day use of the BOOKLY PRO business workspace.

## 1. Sign in

Open admin.html on your installation. Sign in with the email and password created for the owner account. BOOKLY PRO uses Supabase Auth; it is not Google sign-in.

Use Create account for the first owner account on a fresh installation. Use Forgot password? to reset your password. Password reset email delivery depends on the installation's Supabase Auth email configuration.

## 2. Dashboard

The overview shows upcoming appointments, today's appointments, pending items, active services and the combined value of confirmed and completed bookings. This value is an appointment total, not a payment ledger or proof of money collected.

Use the navigation to open the booking register, services, team members and business profile.

## 3. Business profile

Set the business name, public booking slug, notification email, phone and timezone.

The notification email receives alerts for newly confirmed appointments. Keep it current and make sure the mailbox is monitored.

The public booking slug is part of the customer-facing URL. Use lowercase letters, numbers and hyphens. Avoid changing it after sharing the booking link, because old links will no longer point to the same slug.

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

## 11. Email notifications

BOOKLY sends an appointment-confirmation email to the customer and a new confirmed-booking alert to the business notification email. The owner can later cancel the appointment; the customer then receives a cancellation email.

Email delivery requires the owner/operator to configure Resend and a verified sender domain in the Supabase project. Owner account verification and password recovery use Supabase Auth email settings instead.

If an email is not delivered, first check the booking register to see whether the appointment was saved. Then check Resend and Supabase function logs. Email failure does not necessarily mean the booking itself failed.

## 12. Recommended daily routine

1. Review today's and upcoming appointments.
2. Keep services, prices, durations and staff status current.
3. Update opening hours and blocked periods before holidays or absences.
4. Mark attended appointments as completed and missed appointments as no-show.
5. Monitor the business notification mailbox.
6. Export customer or booking CSV files when needed and store them securely.
7. Periodically review database backups and account access.

## 13. Product limitations

The current release does not include online payments, SMS notifications, Google Calendar synchronization, recurring appointments or native mobile apps.
