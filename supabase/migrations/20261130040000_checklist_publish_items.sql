-- Let one character card hold many 出片 checklist rows.
-- Existing shopping and handmade rows stay valid: this only adds a third
-- allowed shape. Publish rows do not feed the yearly IG goal or the wig board.
-- Run after 20261128180000_cosplay_control_studio.sql.

alter table public.checklist_items drop constraint if exists checklist_items_shape_chk;

alter table public.checklist_items
add constraint checklist_items_shape_chk check (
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
  or (
    list_type = 'publish'
    and character_id is not null
    and category = 'look'
    and schedule_month is null
  )
);

comment on table public.checklist_items is 'Shopping lists, handmade / wig-styling tasks, and per-character publish checklists. category wig plus schedule_month feeds the monthly wig board. publish rows are looks on a character card and do not count toward the yearly IG goal.';
