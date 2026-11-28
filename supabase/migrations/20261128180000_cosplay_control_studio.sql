-- Cosplay Control Studio
-- Personal schema for characters, checklists, IG posts, Colour Con lenses,
-- appearances, yearly goals, and private IG image storage.
-- Apply in the Supabase SQL editor, or with the Supabase CLI (`supabase db push`).
-- The Data API requires explicit grants (Supabase no longer exposes new public
-- tables automatically). RLS limits every API row to auth.uid().

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

revoke all on function public.touch_updated_at() from public;
revoke all on function public.touch_updated_at() from anon, authenticated;

create table public.characters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  series text not null default '',
  version text not null default '',
  gender text not null default 'female',
  status text not null default 'wishlist',
  expected_month text,
  venue text not null default '',
  is_collab boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint characters_name_len check (char_length(btrim(name)) between 1 and 200),
  constraint characters_series_len check (char_length(series) <= 200),
  constraint characters_version_len check (char_length(version) <= 80),
  constraint characters_venue_len check (char_length(venue) <= 200),
  constraint characters_gender_chk check (gender in ('female', 'male')),
  constraint characters_status_chk check (status in ('wishlist', 'preparing', 'cosplayed', 'archived')),
  constraint characters_month_chk check (
    expected_month is null or expected_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'
  )
);

create table public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  character_id uuid references public.characters (id) on delete cascade,
  list_type text not null,
  category text not null,
  label text not null,
  done boolean not null default false,
  schedule_month text,
  priority integer not null default 2,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint checklist_items_label_len check (char_length(btrim(label)) between 1 and 300),
  constraint checklist_items_priority_chk check (priority between 1 and 3),
  constraint checklist_items_shape_chk check (
    (
      list_type = 'shopping'
      and character_id is not null
      and category in ('costume', 'wig', 'shoes', 'socks', 'props')
      and schedule_month is null
    )
    or (
      list_type = 'handmade'
      and category in ('craft', 'wig')
      and (schedule_month is null or schedule_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
    )
  )
);

create table public.ig_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  character_id uuid references public.characters (id) on delete set null,
  title text not null,
  status text not null default 'unshot',
  content_types text[] not null default '{}',
  caption text not null default '',
  published_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ig_posts_title_len check (char_length(btrim(title)) between 1 and 200),
  constraint ig_posts_caption_len check (char_length(caption) <= 5000),
  constraint ig_posts_status_chk check (status in ('unshot', 'editing', 'draft', 'published')),
  constraint ig_posts_types_chk check (
    content_types <@ array['pics', 'reel', 'dance', 'makeup', 'recreate', 'vlog', 'cp', 'daynight']::text[]
  )
);

create table public.ig_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  character_id uuid references public.characters (id) on delete set null,
  ig_post_id uuid references public.ig_posts (id) on delete cascade,
  label text not null default '',
  url text not null default '',
  storage_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ig_assets_label_len check (char_length(label) <= 200),
  constraint ig_assets_has_source_chk check (char_length(url) > 0 or storage_path is not null)
);

create table public.lenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  colour text not null,
  cycle_days integer not null,
  opened_on date,
  expiry_on date generated always as (
    case
      when opened_on is null then null
      else opened_on + cycle_days
    end
  ) stored,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lenses_colour_len check (char_length(btrim(colour)) between 1 and 120),
  constraint lenses_notes_len check (char_length(notes) <= 1000),
  constraint lenses_cycle_chk check (cycle_days between 1 and 3650)
);

create table public.appearances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  character_id uuid references public.characters (id) on delete set null,
  title text not null,
  event_date date not null,
  venue text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint appearances_title_len check (char_length(btrim(title)) between 1 and 200),
  constraint appearances_venue_len check (char_length(venue) <= 200),
  constraint appearances_notes_len check (char_length(notes) <= 2000)
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  year integer not null,
  ig_target integer not null default 80,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint goals_year_chk check (year between 2000 and 2100),
  constraint goals_target_chk check (ig_target between 1 and 999),
  constraint goals_user_year_key unique (user_id, year)
);

create index characters_user_status_idx on public.characters (user_id, status);
create index checklist_items_user_character_idx on public.checklist_items (user_id, character_id);
create index checklist_items_user_month_idx on public.checklist_items (user_id, schedule_month) where schedule_month is not null;
create index ig_posts_user_status_idx on public.ig_posts (user_id, status);
create index ig_posts_user_published_idx on public.ig_posts (user_id, published_on);
create index ig_posts_character_idx on public.ig_posts (character_id);
create index ig_assets_user_character_idx on public.ig_assets (user_id, character_id);
create index ig_assets_post_idx on public.ig_assets (ig_post_id);
create index lenses_user_expiry_idx on public.lenses (user_id, expiry_on);
create index appearances_user_date_idx on public.appearances (user_id, event_date);
create index goals_user_year_idx on public.goals (user_id, year);

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'characters',
    'checklist_items',
    'ig_posts',
    'ig_assets',
    'lenses',
    'appearances',
    'goals'
  ]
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
  foreach tbl in array array[
    'characters',
    'checklist_items',
    'ig_posts',
    'ig_assets',
    'lenses',
    'appearances',
    'goals'
  ]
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

comment on table public.characters is 'Cosplay characters across wishlist, preparing, cosplayed, and archived.';
comment on table public.checklist_items is 'Shopping lists and handmade / wig-styling tasks. category wig plus schedule_month feeds the monthly wig board.';
comment on table public.ig_posts is 'Instagram items linked to a character. Yearly goal counts status = published.';
comment on table public.ig_assets is 'Image links or Supabase Storage paths for a character and optional IG post.';
comment on table public.lenses is 'Colour contact lenses. expiry_on is opened_on + cycle_days.';
comment on table public.appearances is 'Upcoming and past 出角 events.';
comment on table public.goals is 'Per-year Instagram post target. The app defaults to 80 until a row is saved.';
comment on column public.lenses.expiry_on is 'Generated expiry date. The app also calculates this locally so localStorage mode matches.';

do $$
declare
  tbl text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach tbl in array array[
      'characters',
      'checklist_items',
      'ig_posts',
      'ig_assets',
      'lenses',
      'appearances',
      'goals'
    ]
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
  'ig-assets',
  'ig-assets',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists ccs_ig_assets_select on storage.objects;
drop policy if exists ccs_ig_assets_insert on storage.objects;
drop policy if exists ccs_ig_assets_update on storage.objects;
drop policy if exists ccs_ig_assets_delete on storage.objects;

create policy ccs_ig_assets_select
on storage.objects
for select
to authenticated
using (
  bucket_id = 'ig-assets'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy ccs_ig_assets_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'ig-assets'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy ccs_ig_assets_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'ig-assets'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'ig-assets'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy ccs_ig_assets_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'ig-assets'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
