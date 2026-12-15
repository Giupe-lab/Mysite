# BOOKLY PRO — Owner User Guide

This guide explains the day-to-day use of the BOOKLY PRO business workspace.

## 1. Sign in

Open admin.html on your installation. Sign in with the email and password created for the owner account. BOOKLY PRO uses Supabase Auth; it is not Google sign-in.

Use Create account for the first owner account on a fresh installation. Use Forgot password? to reset your password. Password reset email delivery depends on the installation's Supabase Auth email configuration.

## 2. Dashboard

The overview shows upcoming appointments, any pending items, the number of active services and a short list of the next appointments.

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

## 7. Block time off

Use Block time off to make a period unavailable, for example holidays, breaks or staff absence. Select a team member to block only that person's time, or leave the selection empty to block the period for the whole business.

The end time must be later than the start time. A blocked period is excluded from public availability.

## 8. Booking register and appointment requests

Customers submit requests from the public booking page without creating an account. Each request is saved as a pending appointment.

In Booking register, review the customer, service, team member and requested time. Use the available action to confirm or cancel the request.

- **Pending:** received and awaiting the business's decision.
- **Confirmed:** accepted by the business.
- **Cancelled:** no longer active; cancelled time can become available again.
- **Completed / No-show:** appointment outcome statuses supported by the database.

A customer request is not confirmed until the business confirms it. Contact the customer if additional information is needed.

## 9. Customer-facing booking page

The public URL follows this format:

    https://YOUR-HOST/bookly/booking.html?business=YOUR-BUSINESS-SLUG

Customers choose an active service, an active team member, a date and an available time. They provide their name and email; phone and notes are optional.

Share the public URL only after checking services, staff and opening hours.

## 10. Email notifications

BOOKLY sends an appointment-confirmation email to the customer and a new confirmed-booking alert to the business notification email. The owner can later cancel the appointment; the customer then receives a cancellation email.

Email delivery requires the owner/operator to configure Resend and a verified sender domain in the Supabase project. Owner account verification and password recovery use Supabase Auth email settings instead.

If an email is not delivered, first check the booking register to see whether the appointment was saved. Then check Resend and Supabase function logs. Email failure does not necessarily mean the booking itself failed.

## 11. Recommended daily routine

1. Review pending requests.
2. Confirm or cancel each request after checking availability.
3. Keep services, prices, durations and staff status current.
4. Update opening hours and blocked periods before holidays or absences.
5. Monitor the business notification mailbox.
6. Periodically review database backups and account access.

## 12. Product limitations

The current release does not include online payments, SMS notifications, Google Calendar synchronization, recurring appointments or native mobile apps.
