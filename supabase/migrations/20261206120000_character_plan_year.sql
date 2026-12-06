-- Planning year on each character card.
-- Apply after 20261201120000_lens_photos_and_reminders.sql. Do not edit older files.
-- Do not backfill. Existing rows stay null until the app saves them.
-- Null means the app still defaults the year from expected_month when that
-- value is YYYY-MM, and shows 待定 when the month is empty.
-- An empty string means the user explicitly chose 待定, even if expected_month
-- already contains a year. A four-digit value is the chosen year.

alter table public.characters
  add column plan_year text;

alter table public.characters
  add constraint characters_plan_year_chk check (
    plan_year is null
    or plan_year = ''
    or plan_year ~ '^(200[0-9]|20[1-9][0-9]|2100)$'
  );

comment on column public.characters.plan_year is
  'Year chosen on the character card (2000-2100). Null: not stored yet; the app defaults to the year of expected_month, or 待定 when the month is empty. Empty string: the user chose 待定.';
