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

alter table public.guides add column if not exists resumo_content text;
alter table public.guides add column if not exists personagens_content text;
alter table public.guides add column if not exists historia_content text;
alter table public.guides add column if not exists pistas_content text;
alter table public.figures add column if not exists category text not null default 'historia';
