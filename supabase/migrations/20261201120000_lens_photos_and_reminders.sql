-- Colour Con photos, condition checks, and reminder delivery.
-- Apply after 20261128180000_cosplay_control_studio.sql and
-- 20261130040000_checklist_publish_items.sql. Do not edit those files.
-- The browser keeps using the anon / publishable key. The scheduled
-- function uses the project secret key and bypasses RLS only on the server.

alter table public.lenses
  add column condition text not null default 'ok',
  add column last_checked_on date;

alter table public.lenses
  add constraint lenses_condition_chk check (condition in ('ok', 'low_solution', 'dried', 'retired'));

comment on column public.lenses.condition is 'ok, low_solution, dried, or retired. Dried and retired pairs are not nagged for the fortnightly check.';
comment on column public.lenses.last_checked_on is 'Hong Kong calendar date of the last 已檢查 action. Null means the 14-day timer starts at created_at.';

create table public.lens_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lens_id uuid not null references public.lenses (id) on delete cascade,
  label text not null default '',
  url text not null default '',
  storage_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lens_photos_label_len check (char_length(label) <= 200),
  constraint lens_photos_has_source_chk check (char_length(url) > 0 or storage_path is not null)
);

create index lens_photos_lens_idx on public.lens_photos (lens_id);
create index lens_photos_user_lens_idx on public.lens_photos (user_id, lens_id);

create table public.reminder_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  lens_expiry boolean not null default true,
  appearance boolean not null default true,
  wig boolean not null default true,
  lens_check boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint push_subscriptions_user_endpoint_key unique (user_id, endpoint),
  constraint push_subscriptions_endpoint_chk check (endpoint like 'https://%' and char_length(endpoint) <= 2000),
  constraint push_subscriptions_key_len check (char_length(p256dh) between 1 and 300 and char_length(auth) between 1 and 300),
  constraint push_subscriptions_agent_len check (char_length(user_agent) <= 300)
);

create table public.notification_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  dedupe_key text not null,
  kind text not null,
  sent_on date not null,
  created_at timestamptz not null default now(),
  constraint notification_log_user_key unique (user_id, dedupe_key),
  constraint notification_log_kind_chk check (kind in ('lens_expiry', 'appearance', 'wig', 'lens_check')),
  constraint notification_log_key_len check (char_length(dedupe_key) between 1 and 200)
);

comment on table public.lens_photos is 'Order or product photos for a Colour Con pair. url is a link or local data URL; storage_path is the private lens-photos object.';
comment on table public.reminder_settings is 'Per-user switches for in-app and Web Push reminders. Missing row means all four are on.';
comment on table public.push_subscriptions is 'Web Push subscriptions for installed PWAs. One row per user and endpoint.';
comment on table public.notification_log is 'Dedupe keys for push already sent. The browser does not read this table.';

do $$
declare
  tbl text;
begin
  foreach tbl in array array['lens_photos', 'reminder_settings', 'push_subscriptions']
  loop
    execute format('drop trigger if exists %I on public.%I', tbl || '_touch', tbl);
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.touch_updated_at()',
      tbl || '_touch',
      tbl
    );
    execute format('alter table public.%I replica identity full', tbl);
  end loop;
end;
$$;

do $$
declare
  tbl text;
begin
  foreach tbl in array array['lens_photos', 'reminder_settings', 'push_subscriptions']
  loop
    execute format('revoke all on table public.%I from anon, public', tbl);
    execute format(
      'grant select, insert, update, delete on table public.%I to authenticated, service_role',
      tbl
    );
    execute format('alter table public.%I enable row level security', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_select', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_insert', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_update', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_delete', tbl);
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
      tbl || '_select',
      tbl
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',
      tbl || '_insert',
      tbl
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      tbl || '_update',
      tbl
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',
      tbl || '_delete',
      tbl
    );
  end loop;
end;
$$;

revoke all on table public.notification_log from anon, authenticated, public;
grant select, insert, update, delete on table public.notification_log to service_role;
alter table public.notification_log enable row level security;

do $$
declare
  tbl text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach tbl in array array['lens_photos', 'reminder_settings']
    loop
      begin
        execute format('alter publication supabase_realtime add table public.%I', tbl);
      exception
        when duplicate_object then
          null;
      end;
    end loop;
  end if;
end;
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'lens-photos',
  'lens-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists ccs_lens_photos_select on storage.objects;
drop policy if exists ccs_lens_photos_insert on storage.objects;
drop policy if exists ccs_lens_photos_update on storage.objects;
drop policy if exists ccs_lens_photos_delete on storage.objects;

create policy ccs_lens_photos_select
on storage.objects
for select
to authenticated
using (
  bucket_id = 'lens-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy ccs_lens_photos_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'lens-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy ccs_lens_photos_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'lens-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'lens-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy ccs_lens_photos_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'lens-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
