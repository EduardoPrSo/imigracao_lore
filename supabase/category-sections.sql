alter table public.guides add column if not exists resumo_content text;
alter table public.guides add column if not exists personagens_content text;
alter table public.guides add column if not exists historia_content text;
alter table public.guides add column if not exists pistas_content text;

alter table public.figures add column if not exists category text not null default 'historia';

update public.guides
set historia_content = coalesce(historia_content, content)
where historia_content is null and content is not null;
