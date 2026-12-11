-- BOOKLY PRO production schema
-- Apply to a dedicated Supabase project. Designed for one business workspace per owner.
create extension if not exists pgcrypto;
create extension if not exists btree_gist;

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$'),
  timezone text not null default 'Europe/Rome',
  contact_email text,
  contact_phone text,
  address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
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
  customer_name text not null check (char_length(customer_name) between 2 and 120),
  customer_email text not null,
  customer_phone text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled','completed')),
  customer_notes text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index if not exists businesses_owner_idx on public.businesses(owner_id);
create index if not exists services_business_active_idx on public.services(business_id,is_active);
create index if not exists bookings_business_starts_idx on public.bookings(business_id,starts_at);
create index if not exists bookings_service_starts_idx on public.bookings(service_id,starts_at);

alter table public.businesses enable row level security;
alter table public.services enable row level security;
alter table public.business_hours enable row level security;
alter table public.bookings enable row level security;

drop policy if exists "owners manage their businesses" on public.businesses;
create policy "owners manage their businesses" on public.businesses for all to authenticated
using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

drop policy if exists "owners manage their services" on public.services;
create policy "owners manage their services" on public.services for all to authenticated
using (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid())))
with check (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid())));

drop policy if exists "owners manage business hours" on public.business_hours;
create policy "owners manage business hours" on public.business_hours for all to authenticated
using (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid())))
with check (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid())));

drop policy if exists "owners manage bookings" on public.bookings;
create policy "owners manage bookings" on public.bookings for all to authenticated
using (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid())))
with check (exists(select 1 from public.businesses b where b.id=business_id and b.owner_id=(select auth.uid())));

grant select,insert,update,delete on public.businesses,public.services,public.business_hours,public.bookings to authenticated;
grant usage on schema public to anon,authenticated;
grant select on public.services to anon,authenticated;
grant select on public.business_hours to anon,authenticated;
-- Expose only non-sensitive business profile fields through a narrow public view.
-- The underlying businesses table remains owner-only; owner_id and contact details are not public.
revoke all on public.businesses from anon;
drop policy if exists "public can view business public details" on public.businesses;
drop view if exists public.public_businesses;
create view public.public_businesses as
  select id,name,slug,timezone from public.businesses;
grant select on public.public_businesses to anon,authenticated;
drop policy if exists "public can view active services" on public.services;
create policy "public can view active services" on public.services for select to anon,authenticated using (is_active=true);
drop policy if exists "public can view business hours" on public.business_hours;
create policy "public can view business hours" on public.business_hours for select to anon,authenticated using (true);

-- Only the trusted Edge Function uses this RPC. No direct anonymous booking INSERT policy.
create or replace function public.create_public_booking(
  p_business_id uuid,
  p_service_id uuid,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_starts_at timestamptz,
  p_customer_notes text default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_business public.businesses%rowtype;
  v_service public.services%rowtype;
  v_start_local timestamp;
  v_end_at timestamptz;
  v_open time;
  v_close time;
  v_closed boolean;
  v_booking_id uuid;
begin
  select * into v_business from public.businesses where id=p_business_id for update;
  if not found then raise exception 'BUSINESS_NOT_FOUND'; end if;

  select * into v_service from public.services
   where id=p_service_id and business_id=p_business_id and is_active=true;
  if not found then raise exception 'SERVICE_NOT_AVAILABLE'; end if;

  if length(trim(p_customer_name)) < 2 or length(trim(p_customer_name)) > 120 then
    raise exception 'INVALID_CUSTOMER_NAME';
  end if;
  if length(trim(p_customer_email)) < 5 or length(trim(p_customer_email)) > 254 or position('@' in p_customer_email)=0 then
    raise exception 'INVALID_CUSTOMER_EMAIL';
  end if;
  if p_starts_at <= now() then raise exception 'BOOKING_IN_PAST'; end if;

  v_start_local := p_starts_at at time zone v_business.timezone;
  select opens_at,closes_at,is_closed into v_open,v_close,v_closed
    from public.business_hours
   where business_id=p_business_id
     and weekday=extract(dow from v_start_local)::smallint;
  if not found or v_closed or v_open is null or v_close is null then
    raise exception 'BUSINESS_CLOSED';
  end if;
  if v_start_local::time < v_open or (v_start_local + make_interval(mins=>v_service.duration_minutes))::time > v_close then
    raise exception 'OUTSIDE_BUSINESS_HOURS';
  end if;

  v_end_at := p_starts_at + make_interval(mins=>v_service.duration_minutes);
  if exists (
    select 1 from public.bookings b
     where b.business_id=p_business_id
       and b.status in ('pending','confirmed')
       and tstzrange(b.starts_at,b.ends_at,'[)') && tstzrange(p_starts_at,v_end_at,'[)')
  ) then raise exception 'SLOT_UNAVAILABLE'; end if;

  insert into public.bookings(business_id,service_id,customer_name,customer_email,customer_phone,starts_at,ends_at,status,customer_notes)
  values(p_business_id,p_service_id,trim(p_customer_name),lower(trim(p_customer_email)),nullif(trim(coalesce(p_customer_phone,'')),''),p_starts_at,v_end_at,'pending',nullif(trim(coalesce(p_customer_notes,'')),''))
  returning id into v_booking_id;
  return v_booking_id;
end;
$$;

revoke all on function public.create_public_booking(uuid,uuid,text,text,text,timestamptz,text) from public,anon,authenticated;
grant execute on function public.create_public_booking(uuid,uuid,text,text,text,timestamptz,text) to service_role;

-- updated_at maintenance
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at=now(); return new; end; $$;
drop trigger if exists businesses_set_updated_at on public.businesses;
create trigger businesses_set_updated_at before update on public.businesses for each row execute function public.set_updated_at();

-- No customer-facing access to booking rows: authenticated owners only through RLS.
