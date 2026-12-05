begin;

alter table public.events
  add column if not exists icon_display text not null default 'celebrant',
  add column if not exists venue_address text,
  add column if not exists occasion_label text,
  add column if not exists theme_style text;

alter table public.registrations
  add column if not exists party_size integer not null default 1;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'events_icon_display_valid') then
    alter table public.events
      add constraint events_icon_display_valid
      check (icon_display in ('celebrant', 'event', 'initials'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'events_theme_style_valid') then
    alter table public.events
      add constraint events_theme_style_valid
      check (theme_style is null or theme_style in ('kiddie', 'boho', 'cartoon'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'events_occasion_label_length') then
    alter table public.events
      add constraint events_occasion_label_length
      check (occasion_label is null or char_length(occasion_label) <= 24);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'events_venue_address_length') then
    alter table public.events
      add constraint events_venue_address_length
      check (venue_address is null or char_length(venue_address) <= 300);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'registrations_party_size_valid') then
    alter table public.registrations
      add constraint registrations_party_size_valid
    check (party_size >= 1);
  end if;
end
$$;

commit;
