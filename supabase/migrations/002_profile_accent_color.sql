alter table public.profiles
  add column if not exists accent_color text;

update public.profiles
set accent_color = '#255F4B'
where accent_color is null;

alter table public.profiles
  alter column accent_color set default '#255F4B',
  alter column accent_color set not null;

alter table public.profiles
  drop constraint if exists profiles_accent_color_format;

alter table public.profiles
  add constraint profiles_accent_color_format
  check (accent_color ~ '^#[0-9A-Fa-f]{6}$');
