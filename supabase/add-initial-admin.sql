update public.profiles
set is_super_admin = true
where discord_id = '491713426196922400';

insert into public.admins (user_id)
select id
from public.profiles
where discord_id = '491713426196922400'
on conflict (user_id) do nothing;

select id, discord_id, display_name, is_super_admin
from public.profiles
where discord_id = '491713426196922400';
