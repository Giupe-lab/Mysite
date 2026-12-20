-- BOOKLY PRO 0.7.0 — Google Calendar connection and sync queue
-- Apply after the 0.6.0 migration in a dedicated BOOKLY Supabase project only.
begin;

alter table bookly_pro.appointments
  add column if not exists google_event_id text,
  add column if not exists google_calendar_id text;

create table if not exists bookly_pro.google_calendar_connections (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null unique references bookly_pro.businesses(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  calendar_id text not null default 'primary',
  calendar_name text not null default 'Primary calendar',
  refresh_token_ciphertext text not null,
  refresh_token_iv text not null,
  sync_outbound boolean not null default true,
  sync_inbound boolean not null default true,
  status text not null default 'connected' check(status in ('connected','needs_reauth','error')),
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists google_calendar_connections_owner_idx on bookly_pro.google_calendar_connections(owner_user_id);

create table if not exists bookly_pro.google_oauth_states (
  state_hash text primary key,
  business_id uuid not null references bookly_pro.businesses(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists google_oauth_states_expiry_idx on bookly_pro.google_oauth_states(expires_at);

create table if not exists bookly_pro.google_calendar_sync_queue (
  id bigserial primary key,
  business_id uuid not null references bookly_pro.businesses(id) on delete cascade,
  appointment_id uuid not null references bookly_pro.appointments(id) on delete cascade,
  operation text not null check(operation in ('upsert','delete')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  unique(appointment_id)
);
create index if not exists google_calendar_sync_due_idx on bookly_pro.google_calendar_sync_queue(next_attempt_at,created_at);

alter table bookly_pro.google_calendar_connections enable row level security;
alter table bookly_pro.google_oauth_states enable row level security;
alter table bookly_pro.google_calendar_sync_queue enable row level security;

create policy "owners read own Google Calendar connection"
 on bookly_pro.google_calendar_connections for select to authenticated
 using(owner_user_id=(select auth.uid()));
revoke all on bookly_pro.google_calendar_connections from anon,authenticated;
grant select on bookly_pro.google_calendar_connections to authenticated;
revoke all on bookly_pro.google_oauth_states from anon,authenticated;
revoke all on bookly_pro.google_calendar_sync_queue from anon,authenticated;
grant all on bookly_pro.google_calendar_connections,bookly_pro.google_oauth_states,bookly_pro.google_calendar_sync_queue to service_role;
grant usage,select on sequence bookly_pro.google_calendar_sync_queue_id_seq to service_role;

create or replace function bookly_pro.enqueue_google_calendar_sync()
returns trigger language plpgsql security definer set search_path=pg_catalog,bookly_pro as $$
declare op text;
begin
  if TG_OP='DELETE' then
    op := 'delete';
    insert into bookly_pro.google_calendar_sync_queue(business_id,appointment_id,operation)
      values(old.business_id,old.id,op)
      on conflict(appointment_id) do update set operation='delete',attempts=0,next_attempt_at=now(),last_error=null;
    return old;
  end if;
  if new.status='confirmed' then
    op := 'upsert';
  else
    op := 'delete';
  end if;
  insert into bookly_pro.google_calendar_sync_queue(business_id,appointment_id,operation)
    values(new.business_id,new.id,op)
    on conflict(appointment_id) do update set operation=excluded.operation,attempts=0,next_attempt_at=now(),last_error=null;
  return new;
end; $$;
revoke all on function bookly_pro.enqueue_google_calendar_sync() from public,anon,authenticated,service_role;
drop trigger if exists enqueue_google_calendar_sync on bookly_pro.appointments;
create trigger enqueue_google_calendar_sync
 after insert or update of status,starts_at,ends_at,service_id,staff_id on bookly_pro.appointments
 for each row execute function bookly_pro.enqueue_google_calendar_sync();

commit;
