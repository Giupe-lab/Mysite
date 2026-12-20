-- BOOKLY PRO 0.6.0 — payments, customer self-service and reminders
-- Apply only to a dedicated BOOKLY PRO Supabase project after database/schema.sql.
begin;

alter table bookly_pro.businesses
  add column if not exists payment_mode text not null default 'none',
  add column if not exists deposit_percent integer not null default 30,
  add column if not exists customer_cancellation_notice_hours integer not null default 24,
  add column if not exists public_base_url text;
alter table bookly_pro.businesses drop constraint if exists businesses_payment_mode_check;
alter table bookly_pro.businesses add constraint businesses_payment_mode_check check(payment_mode in ('none','full','deposit'));
alter table bookly_pro.businesses drop constraint if exists businesses_deposit_percent_check;
alter table bookly_pro.businesses add constraint businesses_deposit_percent_check check(deposit_percent between 1 and 99);
alter table bookly_pro.businesses drop constraint if exists businesses_cancellation_notice_check;
alter table bookly_pro.businesses add constraint businesses_cancellation_notice_check check(customer_cancellation_notice_hours between 0 and 720);

alter table bookly_pro.appointments drop constraint if exists appointments_status_check;
alter table bookly_pro.appointments add constraint appointments_status_check
  check(status in ('pending','pending_payment','confirmed','completed','cancelled','no_show'));

create table if not exists bookly_pro.payments (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references bookly_pro.businesses(id) on delete cascade,
 appointment_id uuid not null references bookly_pro.appointments(id) on delete cascade,
 amount_cents integer not null check(amount_cents > 0),
 currency text not null check(currency ~ '^[a-z]{3}$'),
 payment_type text not null check(payment_type in ('full','deposit')),
 status text not null default 'pending' check(status in ('pending','paid','failed','expired','refunded','partially_refunded')),
 stripe_checkout_session_id text unique,
 stripe_payment_intent_id text unique,
 checkout_url text,
 paid_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(id,business_id)
);
create index if not exists payments_business_created_idx on bookly_pro.payments(business_id,created_at desc);
create index if not exists payments_appointment_idx on bookly_pro.payments(appointment_id);
create unique index if not exists payments_one_pending_per_appointment on bookly_pro.payments(appointment_id) where status='pending';

create table if not exists bookly_pro.customer_manage_tokens (
 id uuid primary key default gen_random_uuid(),
 appointment_id uuid not null references bookly_pro.appointments(id) on delete cascade,
 token_hash text not null unique,
 expires_at timestamptz not null,
 revoked_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists customer_manage_tokens_appointment_idx on bookly_pro.customer_manage_tokens(appointment_id);
create index if not exists customer_manage_tokens_expiry_idx on bookly_pro.customer_manage_tokens(expires_at);

create table if not exists bookly_pro.notification_outbox (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references bookly_pro.businesses(id) on delete cascade,
 appointment_id uuid not null references bookly_pro.appointments(id) on delete cascade,
 notification_type text not null check(notification_type in ('reminder_24h','reminder_2h')),
 scheduled_at timestamptz not null,
 status text not null default 'pending' check(status in ('pending','sending','sent','failed','cancelled')),
 attempts integer not null default 0,
 claimed_at timestamptz,
 sent_at timestamptz,
 last_error text,
 created_at timestamptz not null default now(),
 unique(appointment_id,notification_type)
);
create index if not exists notification_outbox_due_idx on bookly_pro.notification_outbox(status,scheduled_at);

create table if not exists bookly_pro.stripe_webhook_events (
 id text primary key,
 event_type text not null,
 processed_at timestamptz not null default now()
);

alter table bookly_pro.payments enable row level security;
alter table bookly_pro.customer_manage_tokens enable row level security;
alter table bookly_pro.notification_outbox enable row level security;
alter table bookly_pro.stripe_webhook_events enable row level security;

create policy "owners read own payments" on bookly_pro.payments for select to authenticated
 using(exists(select 1 from bookly_pro.businesses b where b.id=business_id and b.owner_user_id=(select auth.uid())));
revoke all on bookly_pro.payments from anon,authenticated;
grant select on bookly_pro.payments to authenticated;
revoke all on bookly_pro.customer_manage_tokens from anon,authenticated;
revoke all on bookly_pro.notification_outbox from anon,authenticated;
revoke all on bookly_pro.stripe_webhook_events from anon,authenticated;
grant all on bookly_pro.payments,bookly_pro.customer_manage_tokens,bookly_pro.notification_outbox,bookly_pro.stripe_webhook_events to service_role;
grant usage on schema bookly_pro to service_role;

create or replace function bookly_pro.sync_appointment_reminders()
returns trigger language plpgsql security definer set search_path=pg_catalog,bookly_pro as $$
declare
 rescheduled boolean := false;
begin
 if TG_OP = 'UPDATE' then
   rescheduled := old.starts_at is distinct from new.starts_at;
 end if;
 if new.status = 'confirmed' then
   insert into bookly_pro.notification_outbox(business_id,appointment_id,notification_type,scheduled_at,status)
   values
     (new.business_id,new.id,'reminder_24h',new.starts_at-interval '24 hours','pending'),
     (new.business_id,new.id,'reminder_2h',new.starts_at-interval '2 hours','pending')
   on conflict(appointment_id,notification_type) do update
     set scheduled_at=excluded.scheduled_at,status='pending',attempts=0,sent_at=null,claimed_at=null,last_error=null
     where bookly_pro.notification_outbox.status <> 'sent' or rescheduled;
   update bookly_pro.notification_outbox set status='cancelled'
     where appointment_id=new.id and status='pending'
       and scheduled_at <= now();
 else
   update bookly_pro.notification_outbox set status='cancelled',claimed_at=null
     where appointment_id=new.id and status in ('pending','sending');
 end if;
 return new;
end; $$;
revoke all on function bookly_pro.sync_appointment_reminders() from public,anon,authenticated;
drop trigger if exists sync_appointment_reminders on bookly_pro.appointments;
create trigger sync_appointment_reminders
 after insert or update of status,starts_at,ends_at on bookly_pro.appointments
 for each row execute function bookly_pro.sync_appointment_reminders();

commit;

-- Enable pg_cron, pg_net and Vault in the Supabase Dashboard before applying scheduling.sql.
