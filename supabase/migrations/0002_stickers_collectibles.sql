-- EMP Space: original sticker reactions and cosmetic collectibles.
-- Apply after 0001_initial_schema.sql in the dedicated EMP Space project.

create table if not exists public.sticker_reactions (
  id text primary key,
  title text not null,
  icon_name text not null,
  accent text not null,
  glow text not null,
  sort_order integer not null default 0,
  is_enabled boolean not null default true
);

insert into public.sticker_reactions(id,title,icon_name,accent,glow,sort_order) values
 ('emp_fire','اشتعال','flame','#FF8A3D','#FF5B35',1),
 ('emp_crown','أسطوري','crown','#F7C948','#D99A16',2),
 ('emp_respect','احترام','medal','#48D7C8','#169F9B',3),
 ('emp_star','مبدع','sparkles','#A78BFA','#7C3AED',4),
 ('emp_rocket','انطلاق','rocket','#5EA7FF','#2563EB',5),
 ('emp_heart','تقدير','heart','#FF6B9D','#E11D73',6)
on conflict (id) do update set title=excluded.title,icon_name=excluded.icon_name,accent=excluded.accent,glow=excluded.glow,sort_order=excluded.sort_order;

create table if not exists public.post_sticker_reactions (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction_id text not null references public.sticker_reactions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(post_id,user_id,reaction_id)
);
create index if not exists post_sticker_reactions_post_idx on public.post_sticker_reactions(post_id);

create table if not exists public.collectibles (
  id text primary key,
  title text not null,
  description text not null default '',
  rarity text not null check (rarity in ('common','rare','epic','legendary')),
  icon_name text not null,
  accent text not null,
  glow text not null,
  sort_order integer not null default 0,
  is_starter boolean not null default false
);

insert into public.collectibles(id,title,description,rarity,icon_name,accent,glow,sort_order,is_starter) values
 ('nova_core','نواة نوفا','أول شرارة في عالم EMP Space','common','sparkles','#8EDBFF','#278BFF',1,true),
 ('blue_comet','المذنب الأزرق','أثر ضوئي نادر يعبر مجرة EMP','rare','rocket','#55C7FF','#176BFF',2,true),
 ('royal_crest','الشعار الملكي','شارة بنفسجية بتوهج ملكي','epic','shield-check','#C4A5FF','#793BFF',3,true),
 ('chrome_phoenix','العنقاء الكرومية','قطعة أسطورية بتأثير فضي لامع','legendary','flame','#F2F7FF','#A9C5E8',4,false),
 ('solar_crown','التاج الشمسي','تاج ذهبي من مجموعة النخبة','legendary','crown','#FFE28A','#E69B21',5,false)
on conflict (id) do update set title=excluded.title,description=excluded.description,rarity=excluded.rarity,icon_name=excluded.icon_name,accent=excluded.accent,glow=excluded.glow,sort_order=excluded.sort_order,is_starter=excluded.is_starter;

create table if not exists public.user_collectibles (
  user_id uuid not null references public.profiles(id) on delete cascade,
  collectible_id text not null references public.collectibles(id) on delete cascade,
  acquired_at timestamptz not null default now(),
  primary key(user_id,collectible_id)
);

alter table public.sticker_reactions enable row level security;
alter table public.post_sticker_reactions enable row level security;
alter table public.collectibles enable row level security;
alter table public.user_collectibles enable row level security;

drop policy if exists "signed in users read sticker catalog" on public.sticker_reactions;
create policy "signed in users read sticker catalog" on public.sticker_reactions
 for select to authenticated using (is_enabled = true);

drop policy if exists "signed in users read sticker reactions" on public.post_sticker_reactions;
create policy "signed in users read sticker reactions" on public.post_sticker_reactions
 for select to authenticated using (true);
drop policy if exists "users add own sticker reactions" on public.post_sticker_reactions;
create policy "users add own sticker reactions" on public.post_sticker_reactions
 for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "users remove own sticker reactions" on public.post_sticker_reactions;
create policy "users remove own sticker reactions" on public.post_sticker_reactions
 for delete to authenticated using (user_id = auth.uid());

drop policy if exists "signed in users read collectible catalog" on public.collectibles;
create policy "signed in users read collectible catalog" on public.collectibles
 for select to authenticated using (true);
drop policy if exists "users read own collectibles" on public.user_collectibles;
create policy "users read own collectibles" on public.user_collectibles
 for select to authenticated using (user_id = auth.uid());

create or replace function public.claim_starter_collectibles()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  claimed_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  insert into public.user_collectibles (user_id, collectible_id)
  values
    (auth.uid(), 'nova_core'),
    (auth.uid(), 'blue_comet'),
    (auth.uid(), 'royal_crest')
  on conflict (user_id, collectible_id) do nothing;

  get diagnostics claimed_count = row_count;
  return claimed_count;
end;
$$;

revoke all on function public.claim_starter_collectibles() from public;
grant execute on function public.claim_starter_collectibles() to authenticated;
