-- Enable the daily send-reminders call.
-- Run after:
--   1. supabase/migrations/20261224100000_push_runtime.sql
--   2. send-reminders is deployed with verify_jwt disabled
--
-- This script does not contain a project secret key, service role key,
-- or VAPID private key. The cron token is read from public.push_runtime
-- at run time. Do not SELECT that table back into a chat or SQL result.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

do $$
declare
  existing bigint;
begin
  for existing in
    select jobid from cron.job where jobname = 'cosplay-control-studio-reminders'
  loop
    perform cron.unschedule(existing);
  end loop;
end;
$$;

-- 00:00 UTC is 08:00 in Asia/Hong_Kong.
select cron.schedule(
  'cosplay-control-studio-reminders',
  '0 0 * * *',
  $cron$
  select net.http_post(
    url := 'https://tpiemquksgwqylfcrpgp.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-ccs-cron-token', (select cron_token from public.push_runtime where id = 'default')
    ),
    body := '{"action":"run"}'::jsonb,
    timeout_milliseconds := 120000
  ) as request_id;
  $cron$
);
