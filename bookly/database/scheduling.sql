-- BOOKLY PRO 0.6.0 — scheduled reminders
-- Run only after enabling pg_cron, pg_net and Supabase Vault on a dedicated BOOKLY project.
-- Replace all three placeholder values with the buyer's own project details.
-- The cron bearer token is generated inside Supabase Vault; workers validate it through a restricted RPC.

select vault.create_secret('https://YOUR_PROJECT_REF.supabase.co','bookly_project_url');
select vault.create_secret('sb_publishable_YOUR_KEY','bookly_publishable_key');
select vault.create_secret(encode(gen_random_bytes(32),'base64'),'bookly_cron_secret','BOOKLY scheduled worker bearer token');

select cron.schedule(
 'bookly-reminders-every-five-minutes',
 '*/5 * * * *',
 $job$
 select net.http_post(
   url := (select decrypted_secret from vault.decrypted_secrets where name='bookly_project_url') || '/functions/v1/bookly-send-reminders',
   headers := jsonb_build_object(
     'Content-Type','application/json',
     'apikey',(select decrypted_secret from vault.decrypted_secrets where name='bookly_publishable_key'),
     'Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='bookly_cron_secret')
   ),
   body := '{}'::jsonb,
   timeout_milliseconds := 10000
 );
 $job$
);

-- Monitor:
-- select jobid,jobname,schedule,active from cron.job where jobname='bookly-reminders-every-five-minutes';
-- select * from cron.job_run_details order by start_time desc limit 20;
-- Remove:
-- select cron.unschedule('bookly-reminders-every-five-minutes');

-- Google Calendar sync queue worker (uses the same BOOKLY_CRON_SECRET).
select cron.schedule(
 'bookly-google-calendar-sync-every-five-minutes',
 '*/5 * * * *',
 $job$
 select net.http_post(
   url := (select decrypted_secret from vault.decrypted_secrets where name='bookly_project_url') || '/functions/v1/bookly-google-sync',
   headers := jsonb_build_object(
     'Content-Type','application/json',
     'apikey',(select decrypted_secret from vault.decrypted_secrets where name='bookly_publishable_key'),
     'Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='bookly_cron_secret')
   ),
   body := '{}'::jsonb,
   timeout_milliseconds := 20000
 );
 $job$
);

-- Monitor both jobs:
-- select jobid,jobname,schedule,active from cron.job where jobname in ('bookly-reminders-every-five-minutes','bookly-google-calendar-sync-every-five-minutes');
-- Remove Google sync worker:
-- select cron.unschedule('bookly-google-calendar-sync-every-five-minutes');
