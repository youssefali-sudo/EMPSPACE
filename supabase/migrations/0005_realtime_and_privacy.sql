-- EMP Space final phase: enable realtime for the tables used by the app.
-- Safe to run more than once. Run after migrations 0001-0004.

do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.posts;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.post_comments;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.post_likes;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.post_reposts;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.post_sticker_reactions;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.channel_posts;
exception when duplicate_object then null;
end $$;

-- Keep the phone field private: each signed-in user can read only their own row.
alter table public.user_contacts enable row level security;
drop policy if exists "users read own private contact" on public.user_contacts;
create policy "users read own private contact"
  on public.user_contacts for select to authenticated
  using (user_id = auth.uid());

