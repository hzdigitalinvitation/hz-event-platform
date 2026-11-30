-- Per-event invitation customisation.
-- Customers may change ONLY the accent colour; everything else about the invitation comes from
-- the theme that matches events.event_type (see lib/themes.ts).
--
-- Run this BEFORE deploying the app change: the app now selects these two columns.

begin;

alter table public.events
  add column if not exists accent_color text,
  add column if not exists celebrant_name text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'events_accent_color_hex') then
    alter table public.events
      add constraint events_accent_color_hex
      check (accent_color is null or accent_color ~ '^#[0-9a-fA-F]{6}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'events_celebrant_name_length') then
    alter table public.events
      add constraint events_celebrant_name_length
      check (celebrant_name is null or char_length(celebrant_name) between 1 and 120);
  end if;
end
$$;

-- The public invitation page reads events through the existing get_public_event() RPC, whose
-- definition is not part of this repo. Rather than replace it blind, guests fetch the two new
-- fields through this small companion function. It exposes nothing but those two columns, and
-- only for published events.
create or replace function public.get_event_invitation_extras(p_slug text)
returns table (accent_color text, celebrant_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select e.accent_color, e.celebrant_name
  from public.events e
  where e.slug = lower(p_slug)
    and e.status = 'published'
  limit 1
$$;

revoke all on function public.get_event_invitation_extras(text) from public;
grant execute on function public.get_event_invitation_extras(text) to anon, authenticated;

commit;