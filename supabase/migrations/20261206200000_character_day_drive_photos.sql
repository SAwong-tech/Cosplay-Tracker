-- Optional calendar day, one Google Drive link, and reference photos on character cards.
-- Apply after 20261206120000_character_plan_year.sql. Do not edit older files.
-- Do not backfill. Existing rows keep plan_day null and drive_url empty.
-- A day is optional: year and month can be stored first. plan_day stays null until
-- the date is a real calendar day in that year and month (no 31 February).
-- Clearing the day sets plan_day back to null and leaves plan_year and expected_month.
-- The browser keeps using the anon / publishable key. Do not put service_role here.

create or replace function public.character_plan_day_ok(
  plan_year text,
  expected_month text,
  plan_day smallint
) returns boolean
language plpgsql
immutable
set search_path = pg_catalog
as $$
declare
  year_num integer;
  month_num integer;
  leap boolean;
  last_day integer;
begin
  if plan_day is null then
    return true;
  end if;
  if plan_year is null or expected_month is null then
    return false;
  end if;
  if plan_year !~ '^(200[0-9]|20[1-9][0-9]|2100)$' then
    return false;
  end if;
  if expected_month !~ '^(200[0-9]|20[1-9][0-9]|2100)-(0[1-9]|1[0-2])$' then
    return false;
  end if;
  if pg_catalog.left(expected_month, 4) is distinct from plan_year then
    return false;
  end if;
  if plan_day < 1 or plan_day > 31 then
    return false;
  end if;
  year_num := plan_year::integer;
  month_num := pg_catalog.right(expected_month, 2)::integer;
  leap := (year_num % 400 = 0) or (year_num % 4 = 0 and year_num % 100 <> 0);
  last_day := case month_num
    when 2 then case when leap then 29 else 28 end
    when 4 then 30
    when 6 then 30
    when 9 then 30
    when 11 then 30
    else 31
  end;
  return plan_day <= last_day;
end;
$$;

revoke all on function public.character_plan_day_ok(text, text, smallint) from public;
grant execute on function public.character_plan_day_ok(text, text, smallint) to authenticated, service_role;

comment on function public.character_plan_day_ok(text, text, smallint) is
  'True when plan_day is null, or when it is a real day in that character year and month.';

alter table public.characters
  add column plan_day smallint,
  add column drive_url text not null default '';

alter table public.characters
  add constraint characters_plan_day_chk check (
    public.character_plan_day_ok(plan_year, expected_month, plan_day)
  );

alter table public.characters
  add constraint characters_drive_url_chk check (
    drive_url = ''
    or (
      char_length(drive_url) <= 2000
      and drive_url ~ '^https://(drive|docs)\.google\.com/[^[:space:]]+$'
    )
  );

comment on column public.characters.plan_day is
  'Optional calendar day (1-31) for the card year and month. Null means the day is not confirmed yet. Do not backfill.';
comment on column public.characters.drive_url is
  'One https://drive.google.com or https://docs.google.com link. Empty string means no link.';

create table public.character_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  character_id uuid not null references public.characters (id) on delete cascade,
  label text not null default '',
  url text not null default '',
  storage_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint character_photos_label_len check (char_length(label) <= 200),
  constraint character_photos_has_source_chk check (char_length(url) > 0 or storage_path is not null)
);

create index character_photos_character_idx on public.character_photos (character_id);
create index character_photos_user_character_idx on public.character_photos (user_id, character_id);

comment on table public.character_photos is
  'Order or reference photos for a character card. url is a link or local data URL; storage_path is the private character-photos object.';

drop trigger if exists character_photos_touch on public.character_photos;
create trigger character_photos_touch
  before update on public.character_photos
  for each row execute function public.touch_updated_at();

alter table public.character_photos replica identity full;

revoke all on table public.character_photos from anon, public;
grant select, insert, update, delete on table public.character_photos to authenticated, service_role;
alter table public.character_photos enable row level security;

drop policy if exists character_photos_select on public.character_photos;
drop policy if exists character_photos_insert on public.character_photos;
drop policy if exists character_photos_update on public.character_photos;
drop policy if exists character_photos_delete on public.character_photos;

create policy character_photos_select
  on public.character_photos
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy character_photos_insert
  on public.character_photos
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy character_photos_update
  on public.character_photos
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy character_photos_delete
  on public.character_photos
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.character_photos;
    exception
      when duplicate_object then
        null;
    end;
  end if;
end;
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'character-photos',
  'character-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists ccs_character_photos_select on storage.objects;
drop policy if exists ccs_character_photos_insert on storage.objects;
drop policy if exists ccs_character_photos_update on storage.objects;
drop policy if exists ccs_character_photos_delete on storage.objects;

create policy ccs_character_photos_select
on storage.objects
for select
to authenticated
using (
  bucket_id = 'character-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy ccs_character_photos_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'character-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy ccs_character_photos_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'character-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'character-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy ccs_character_photos_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'character-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
