-- BOOKLY PRO 0.6.0-rc1 — base Supabase schema (apply the 0.6.0 migration after this file)
-- Run only in a NEW, dedicated Supabase project. Never run in a project shared with other apps.
create extension if not exists pgcrypto;
create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;
create schema if not exists bookly_pro;

create table if not exists bookly_pro.businesses (
 id uuid primary key default gen_random_uuid(),
 owner_user_id uuid not null references auth.users(id) on delete cascade,
 name text not null check (length(trim(name)) between 2 and 120),
 slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$'),
 email text, phone text, timezone text not null default 'Europe/Rome',
 currency text not null default 'EUR',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists bookly_pro.services (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references bookly_pro.businesses(id) on delete cascade,
 name text not null check (length(trim(name)) between 2 and 120),
 description text, duration_minutes integer not null check(duration_minutes > 0),
 price numeric(10,2) not null default 0 check(price >= 0),
 active boolean not null default true, created_at timestamptz not null default now(),
 unique(id,business_id)
);
create table if not exists bookly_pro.staff (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references bookly_pro.businesses(id) on delete cascade,
 display_name text not null check(length(trim(display_name)) between 2 and 120),
 email text, phone text, active boolean not null default true,
 created_at timestamptz not null default now(), unique(id,business_id)
);
create table if not exists bookly_pro.customers (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references bookly_pro.businesses(id) on delete cascade,
 full_name text not null, email text, phone text, notes text,
 created_at timestamptz not null default now(), unique(id,business_id)
);
create table if not exists bookly_pro.appointments (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references bookly_pro.businesses(id) on delete cascade,
 service_id uuid not null, staff_id uuid not null, customer_id uuid not null,
 starts_at timestamptz not null, ends_at timestamptz not null,
 status text not null default 'pending' check(status in ('pending','confirmed','completed','cancelled','no_show')),
 customer_note text, created_at timestamptz not null default now(),
 check(ends_at > starts_at),
 foreign key(service_id,business_id) references bookly_pro.services(id,business_id),
 foreign key(staff_id,business_id) references bookly_pro.staff(id,business_id),
 foreign key(customer_id,business_id) references bookly_pro.customers(id,business_id)
);
create table if not exists bookly_pro.working_hours (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references bookly_pro.businesses(id) on delete cascade,
 staff_id uuid, weekday smallint not null check(weekday between 0 and 6),
 opens_at time not null, closes_at time not null, active boolean not null default true,
 check(closes_at > opens_at),
 foreign key(staff_id,business_id) references bookly_pro.staff(id,business_id) on delete cascade
);
create table if not exists bookly_pro.blocked_times (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references bookly_pro.businesses(id) on delete cascade,
 staff_id uuid, starts_at timestamptz not null, ends_at timestamptz not null,
 reason text, check(ends_at > starts_at),
 foreign key(staff_id,business_id) references bookly_pro.staff(id,business_id) on delete cascade
);
create table if not exists bookly_pro.public_booking_attempts (
 id uuid primary key default gen_random_uuid(), ip_hash text not null,
 created_at timestamptz not null default now()
);

create index if not exists businesses_owner_user_id_idx on bookly_pro.businesses(owner_user_id);
create index if not exists services_business_id_idx on bookly_pro.services(business_id);
create index if not exists staff_business_id_idx on bookly_pro.staff(business_id);
create index if not exists customers_business_id_idx on bookly_pro.customers(business_id);
create index if not exists appointments_business_id_idx on bookly_pro.appointments(business_id);
create index if not exists appointments_customer_business_idx on bookly_pro.appointments(customer_id,business_id);
create index if not exists appointments_service_business_idx on bookly_pro.appointments(service_id,business_id);
create index if not exists appointments_staff_business_idx on bookly_pro.appointments(staff_id,business_id);
create index if not exists working_hours_staff_business_idx on bookly_pro.working_hours(staff_id,business_id);
create unique index if not exists working_hours_business_day_unique on bookly_pro.working_hours(business_id,weekday) where staff_id is null;
create unique index if not exists working_hours_staff_day_unique on bookly_pro.working_hours(business_id,staff_id,weekday) where staff_id is not null;
create index if not exists blocked_times_staff_business_idx on bookly_pro.blocked_times(staff_id,business_id);
create index if not exists blocked_times_business_id_idx on bookly_pro.blocked_times(business_id);
create index if not exists public_booking_attempts_created_at_idx on bookly_pro.public_booking_attempts(created_at);
alter table bookly_pro.appointments add constraint appointments_staff_no_overlap
 exclude using gist (staff_id with =, tstzrange(starts_at,ends_at,'[)') with &&)
 where (staff_id is not null and status <> 'cancelled');

alter table bookly_pro.businesses enable row level security;
alter table bookly_pro.services enable row level security;
alter table bookly_pro.staff enable row level security;
alter table bookly_pro.customers enable row level security;
alter table bookly_pro.appointments enable row level security;
alter table bookly_pro.working_hours enable row level security;
alter table bookly_pro.blocked_times enable row level security;
alter table bookly_pro.public_booking_attempts enable row level security;

create policy "owners manage their businesses" on bookly_pro.businesses for all to authenticated
 using(owner_user_id=(select auth.uid())) with check(owner_user_id=(select auth.uid()));
create policy "owners manage their services" on bookly_pro.services for all to authenticated
 using(exists(select 1 from bookly_pro.businesses b where b.id=business_id and b.owner_user_id=(select auth.uid())))
 with check(exists(select 1 from bookly_pro.businesses b where b.id=business_id and b.owner_user_id=(select auth.uid())));
create policy "owners manage their staff" on bookly_pro.staff for all to authenticated
 using(exists(select 1 from bookly_pro.businesses b where b.id=business_id and b.owner_user_id=(select auth.uid())))
 with check(exists(select 1 from bookly_pro.businesses b where b.id=business_id and b.owner_user_id=(select auth.uid())));
create policy "owners manage their customers" on bookly_pro.customers for all to authenticated
 using(exists(select 1 from bookly_pro.businesses b where b.id=business_id and b.owner_user_id=(select auth.uid())))
 with check(exists(select 1 from bookly_pro.businesses b where b.id=business_id and b.owner_user_id=(select auth.uid())));
create policy "owners manage their appointments" on bookly_pro.appointments for all to authenticated
 using(exists(select 1 from bookly_pro.businesses b where b.id=business_id and b.owner_user_id=(select auth.uid())))
 with check(exists(select 1 from bookly_pro.businesses b where b.id=business_id and b.owner_user_id=(select auth.uid())));
create policy "owners manage their working hours" on bookly_pro.working_hours for all to authenticated
 using(exists(select 1 from bookly_pro.businesses b where b.id=business_id and b.owner_user_id=(select auth.uid())))
 with check(exists(select 1 from bookly_pro.businesses b where b.id=business_id and b.owner_user_id=(select auth.uid())));
create policy "owners manage their blocked times" on bookly_pro.blocked_times for all to authenticated
 using(exists(select 1 from bookly_pro.businesses b where b.id=business_id and b.owner_user_id=(select auth.uid())))
 with check(exists(select 1 from bookly_pro.businesses b where b.id=business_id and b.owner_user_id=(select auth.uid())));
create policy "service role manages booking attempts" on bookly_pro.public_booking_attempts for all to service_role using(true) with check(true);

grant usage on schema bookly_pro to authenticated, service_role;
grant select,insert,update,delete on all tables in schema bookly_pro to authenticated, service_role;
-- Booking-attempt fingerprints are internal anti-abuse telemetry; only service_role may access them.
revoke all on bookly_pro.public_booking_attempts from authenticated;
alter default privileges in schema bookly_pro grant select,insert,update,delete on tables to authenticated,service_role;

create or replace function bookly_pro.prune_public_booking_attempts()
returns trigger language plpgsql security definer set search_path=pg_catalog,bookly_pro as $$
begin delete from bookly_pro.public_booking_attempts where created_at < now()-interval '24 hours'; return new; end; $$;
revoke all on function bookly_pro.prune_public_booking_attempts() from public,anon,authenticated;
grant execute on function bookly_pro.prune_public_booking_attempts() to service_role;
drop trigger if exists prune_public_booking_attempts_after_insert on bookly_pro.public_booking_attempts;
create trigger prune_public_booking_attempts_after_insert after insert on bookly_pro.public_booking_attempts
 for each row execute function bookly_pro.prune_public_booking_attempts();

-- In Supabase Dashboard > API Settings, add bookly_pro to Exposed schemas.
-- Deploy bookly-public-catalog and bookly-public-booking with JWT verification disabled.
-- Deploy bookly-appointment-status-email with JWT verification enabled.
