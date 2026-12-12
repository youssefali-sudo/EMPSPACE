-- EMP Space Phase 2: X-style reposts.
create table if not exists public.post_reposts (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(post_id,user_id)
);
create index if not exists post_reposts_user_created_idx on public.post_reposts(user_id,created_at desc);
alter table public.post_reposts enable row level security;
drop policy if exists "signed in users read reposts" on public.post_reposts;
create policy "signed in users read reposts" on public.post_reposts
  for select to authenticated using (true);
drop policy if exists "users repost as self" on public.post_reposts;
create policy "users repost as self" on public.post_reposts
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "users remove own reposts" on public.post_reposts;
create policy "users remove own reposts" on public.post_reposts
  for delete to authenticated using (user_id = auth.uid());
