-- BOOKLY PRO 0.7.1 — Vault-backed authentication for scheduled workers
-- Apply after the 0.7.0 Google Calendar migration.
create or replace function bookly_pro.verify_cron_secret(p_token text)
returns boolean
language sql
security definer
set search_path=pg_catalog,vault
as $$
  select exists(
    select 1 from vault.decrypted_secrets
    where name='bookly_cron_secret' and decrypted_secret=p_token
  );
$$;
revoke all on function bookly_pro.verify_cron_secret(text) from public,anon,authenticated;
grant execute on function bookly_pro.verify_cron_secret(text) to service_role;
