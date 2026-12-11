-- BOOKLY PRO — initial Supabase schema blueprint
-- Review and adapt before deployment. Apply in a dedicated Supabase project.
create extension if not exists pgcrypto;

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  timezone text not null default 'Europe/Rome',
  created_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  description text,
  duration_minutes integer not null check (duration_minutes between 5 and 720),
  price numeric(10,2) not null default 0 check (price >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.business_hours (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  opens_at time,
  closes_at time,
  is_closed boolean not null default false,
  unique (business_id, weekday),
  check (is_closed or (opens_at is not null and closes_at is not null and closes_at > opens_at))
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete restrict,
  customer_name text not null,
  customer_email text not null,
  customer_phone text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled','completed')),
  customer_notes text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index if not exists bookings_business_starts_idx on public.bookings (business_id, starts_at);
create index if not exists services_business_active_idx on public.services (business_id, is_active);

alter table public.businesses enable row level security;
alter table public.services enable row level security;
alter table public.business_hours enable row level security;
alter table public.bookings enable row level security;

-- Authenticated owners can access only records belonging to their own business.
create policy "owners manage their businesses" on public.businesses
for all to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create policy "owners manage their services" on public.services
for all to authenticated
using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()))
with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));

create policy "owners manage business hours" on public.business_hours
for all to authenticated
using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()))
with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));

create policy "owners manage bookings" on public.bookings
for all to authenticated
using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()))
with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));

-- Public booking creation should be implemented through a trusted server/Edge Function
-- that validates business hours, active service, tenant ownership and time conflicts.
-- Do NOT add an unrestricted anonymous INSERT policy to bookings.
