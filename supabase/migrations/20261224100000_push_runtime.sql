-- Server-only Web Push runtime for send-reminders.
-- Apply after 20261201120000_lens_photos_and_reminders.sql.
-- The browser, anon, and authenticated roles cannot read this table.
-- The Edge Function uses the platform-injected secret / service role key.
-- cron_token is generated here so the daily job never needs a pasted secret.

create table public.push_runtime (
  id text primary key default 'default',
  vapid_public_key text,
  vapid_private_key text,
  vapid_subject text not null default 'https://sawong-tech.github.io/Cosplay-Tracker/',
  cron_token text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint push_runtime_singleton check (id = 'default'),
  constraint push_runtime_cron_token_len check (char_length(cron_token) between 32 and 200),
  constraint push_runtime_vapid_public_len check (vapid_public_key is null or char_length(vapid_public_key) between 80 and 200),
  constraint push_runtime_vapid_private_len check (vapid_private_key is null or char_length(vapid_private_key) between 20 and 200),
  constraint push_runtime_vapid_subject_len check (char_length(vapid_subject) between 8 and 200),
  constraint push_runtime_vapid_pair check (
    (vapid_public_key is null and vapid_private_key is null)
    or (vapid_public_key is not null and vapid_private_key is not null)
  )
);

comment on table public.push_runtime is 'VAPID key pair and cron token for send-reminders. Not readable by the browser.';
comment on column public.push_runtime.vapid_private_key is 'Web Push private key. service_role only.';
comment on column public.push_runtime.cron_token is 'Shared secret for the daily pg_cron call. Generated in the database.';

drop trigger if exists push_runtime_touch on public.push_runtime;
create trigger push_runtime_touch
before update on public.push_runtime
for each row execute function public.touch_updated_at();

revoke all on table public.push_runtime from anon, authenticated, public;
grant select, insert, update on table public.push_runtime to service_role;
alter table public.push_runtime enable row level security;

insert into public.push_runtime (id, cron_token)
values ('default', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (id) do nothing;
