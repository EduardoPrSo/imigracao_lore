create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  discord_id text unique,
  display_name text,
  avatar_url text,
  is_super_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.admins (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  added_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.guides (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  summary text,
  content text,
  resumo_content text,
  personagens_content text,
  historia_content text,
  pistas_content text,
  cover_image_path text,
  published boolean not null default true,
  sort_order integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.figures (
  id uuid primary key default gen_random_uuid(),
  guide_id uuid not null references public.guides(id) on delete cascade,
  image_path text not null,
  caption text,
  category text not null default 'historia',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.guides add column if not exists resumo_content text;
alter table public.guides add column if not exists personagens_content text;
alter table public.guides add column if not exists historia_content text;
alter table public.guides add column if not exists pistas_content text;
alter table public.guides add column if not exists etapas_content text;
alter table public.figures add column if not exists category text not null default 'historia';

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists guides_touch_updated_at on public.guides;
create trigger guides_touch_updated_at
before update on public.guides
for each row execute function public.touch_updated_at();

create or replace function public.is_admin(uid uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists(select 1 from public.admins where user_id = uid)
    or exists(select 1 from public.profiles where id = uid and is_super_admin = true);
$$;

create or replace function public.sync_own_profile(
  p_discord_id text,
  p_display_name text,
  p_avatar_url text
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  synced_profile public.profiles;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  insert into public.profiles (id, discord_id, display_name, avatar_url)
  values (
    auth.uid(),
    p_discord_id,
    p_display_name,
    p_avatar_url
  )
  on conflict (id) do update
    set discord_id = excluded.discord_id,
        display_name = excluded.display_name,
        avatar_url = excluded.avatar_url
  returning * into synced_profile;

  if p_discord_id = '491713426196922400' then
    update public.profiles
    set is_super_admin = true
    where id = auth.uid()
    returning * into synced_profile;
  end if;

  return synced_profile;
end;
$$;

create or replace function public.get_published_guide_author(p_guide_id uuid)
returns table (
  id uuid,
  display_name text,
  avatar_url text
)
language sql
security definer
set search_path = public
as $$
  select profiles.id, profiles.display_name, profiles.avatar_url
  from public.guides
  join public.profiles on profiles.id = guides.created_by
  where guides.id = p_guide_id
    and guides.published = true;
$$;

alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.guides enable row level security;
alter table public.figures enable row level security;

drop policy if exists "profiles are visible to admins and owner" on public.profiles;
create policy "profiles are visible to admins and owner"
on public.profiles for select
using (auth.uid() = id or public.is_admin(auth.uid()));

drop policy if exists "users can create own profile" on public.profiles;
create policy "users can create own profile"
on public.profiles for insert
with check (auth.uid() = id);

drop policy if exists "users can update basic own profile" on public.profiles;
create policy "admins can update profiles"
on public.profiles for update
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists "admins can manage admins" on public.admins;
create policy "admins can manage admins"
on public.admins for all
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists "published guides are public" on public.guides;
create policy "published guides are public"
on public.guides for select
using (published = true or public.is_admin(auth.uid()));

drop policy if exists "logged in users can read all guides" on public.guides;
create policy "logged in users can read all guides"
on public.guides for select
using (auth.uid() is not null);

drop policy if exists "admins can write guides" on public.guides;
drop policy if exists "logged in users can create guides" on public.guides;
create policy "logged in users can create guides"
on public.guides for insert
with check (auth.uid() is not null);

drop policy if exists "logged in users can update guides" on public.guides;
create policy "logged in users can update guides"
on public.guides for update
using (auth.uid() is not null)
with check (auth.uid() is not null);

drop policy if exists "admins can delete guides" on public.guides;
create policy "admins can delete guides"
on public.guides for delete
using (public.is_admin(auth.uid()));

drop policy if exists "published figures are public" on public.figures;
create policy "published figures are public"
on public.figures for select
using (
  exists (
    select 1 from public.guides
    where guides.id = figures.guide_id
    and (guides.published = true or public.is_admin(auth.uid()))
  )
);

drop policy if exists "logged in users can read all figures" on public.figures;
create policy "logged in users can read all figures"
on public.figures for select
using (auth.uid() is not null);

drop policy if exists "admins can write figures" on public.figures;
drop policy if exists "logged in users can create figures" on public.figures;
create policy "logged in users can create figures"
on public.figures for insert
with check (auth.uid() is not null);

drop policy if exists "logged in users can update figures" on public.figures;
create policy "logged in users can update figures"
on public.figures for update
using (auth.uid() is not null)
with check (auth.uid() is not null);

drop policy if exists "admins can delete figures" on public.figures;
create policy "admins can delete figures"
on public.figures for delete
using (public.is_admin(auth.uid()));

insert into storage.buckets (id, name, public)
values ('figures', 'figures', true)
on conflict (id) do nothing;

drop policy if exists "figure images are public" on storage.objects;
create policy "figure images are public"
on storage.objects for select
using (bucket_id = 'figures');

drop policy if exists "admins can upload figure images" on storage.objects;
drop policy if exists "logged in users can upload figure images" on storage.objects;
create policy "logged in users can upload figure images"
on storage.objects for insert
with check (bucket_id = 'figures' and auth.uid() is not null);

drop policy if exists "admins can update figure images" on storage.objects;
drop policy if exists "logged in users can update figure images" on storage.objects;
create policy "logged in users can update figure images"
on storage.objects for update
using (bucket_id = 'figures' and auth.uid() is not null)
with check (bucket_id = 'figures' and auth.uid() is not null);

drop policy if exists "admins can delete figure images" on storage.objects;
create policy "admins can delete figure images"
on storage.objects for delete
using (bucket_id = 'figures' and public.is_admin(auth.uid()));
