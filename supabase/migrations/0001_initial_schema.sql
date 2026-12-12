-- EMP Space initial database foundation
-- Apply in Supabase SQL Editor for the dedicated EMP Space project.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (username ~ '^[a-zA-Z0-9_]{3,24}$'),
  display_name text not null default 'EMP Space user',
  bio text not null default '' check (char_length(bio) <= 300),
  avatar_url text,
  banner_color text not null default '#3987FF',
  is_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'direct' check (kind in ('direct','group','bot')),
  title text,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  primary key (conversation_id,user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 20000),
  attachment_path text,
  created_at timestamptz not null default now(),
  edited_at timestamptz
);

create index if not exists messages_conversation_created_idx
  on public.messages(conversation_id, created_at desc);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 50000),
  youtube_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists posts_created_idx on public.posts(created_at desc);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(post_id,user_id)
);

create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);

create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followed_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(follower_id,followed_id),
  check (follower_id <> followed_id)
);

create table if not exists public.channels (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  username text unique check (username is null or username ~ '^[a-zA-Z0-9_]{3,24}$'),
  title text not null check (char_length(title) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.channel_members (
  channel_id uuid not null references public.channels(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'subscriber' check (role in ('owner','admin','subscriber')),
  joined_at timestamptz not null default now(),
  primary key(channel_id,user_id)
);

create table if not exists public.channel_posts (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 50000),
  created_at timestamptz not null default now()
);

create table if not exists public.post_reactions (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction text not null check (char_length(reaction) between 1 and 32),
  created_at timestamptz not null default now(),
  primary key(post_id,user_id,reaction)
);

create or replace function public.is_conversation_member(target_conversation uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = target_conversation and user_id = auth.uid()
  );
$$;

create or replace function public.is_channel_member(target_channel uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.channel_members
    where channel_id = target_channel and user_id = auth.uid()
  );
$$;

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
alter table public.follows enable row level security;
alter table public.channels enable row level security;
alter table public.channel_members enable row level security;
alter table public.channel_posts enable row level security;
alter table public.post_reactions enable row level security;

create policy "profiles readable by signed in users" on public.profiles for select to authenticated using (true);
create policy "users create own profile" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "users update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "members view conversations" on public.conversations for select to authenticated using (public.is_conversation_member(id));
create policy "signed in users create conversations" on public.conversations for insert to authenticated with check (created_by = auth.uid());
create policy "members view membership" on public.conversation_members for select to authenticated using (public.is_conversation_member(conversation_id));
create policy "creator adds first conversation members" on public.conversation_members for insert to authenticated with check (
  user_id = auth.uid() or exists(select 1 from public.conversations c where c.id = conversation_id and c.created_by = auth.uid())
);
create policy "members update own membership" on public.conversation_members for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "members read messages" on public.messages for select to authenticated using (public.is_conversation_member(conversation_id));
create policy "members send messages as self" on public.messages for insert to authenticated with check (sender_id = auth.uid() and public.is_conversation_member(conversation_id));
create policy "authors edit own messages" on public.messages for update to authenticated using (sender_id = auth.uid()) with check (sender_id = auth.uid());
create policy "authors delete own messages" on public.messages for delete to authenticated using (sender_id = auth.uid());

create policy "signed in users read posts" on public.posts for select to authenticated using (true);
create policy "users publish own posts" on public.posts for insert to authenticated with check (author_id = auth.uid());
create policy "authors update own posts" on public.posts for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "authors delete own posts" on public.posts for delete to authenticated using (author_id = auth.uid());

create policy "signed in users read likes" on public.post_likes for select to authenticated using (true);
create policy "users like as self" on public.post_likes for insert to authenticated with check (user_id = auth.uid());
create policy "users unlike as self" on public.post_likes for delete to authenticated using (user_id = auth.uid());

create policy "signed in users read comments" on public.post_comments for select to authenticated using (true);
create policy "users comment as self" on public.post_comments for insert to authenticated with check (author_id = auth.uid());
create policy "authors delete own comments" on public.post_comments for delete to authenticated using (author_id = auth.uid());

create policy "signed in users read follows" on public.follows for select to authenticated using (true);
create policy "users follow as self" on public.follows for insert to authenticated with check (follower_id = auth.uid());
create policy "users unfollow as self" on public.follows for delete to authenticated using (follower_id = auth.uid());

create policy "public channels readable" on public.channels for select to authenticated using (is_public or owner_id = auth.uid() or public.is_channel_member(id));
create policy "users create own channels" on public.channels for insert to authenticated with check (owner_id = auth.uid());
create policy "owners update channels" on public.channels for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners delete channels" on public.channels for delete to authenticated using (owner_id = auth.uid());

create policy "members read channel membership" on public.channel_members for select to authenticated using (public.is_channel_member(channel_id) or exists(select 1 from public.channels c where c.id = channel_id and c.is_public));
create policy "users join channels as subscriber" on public.channel_members for insert to authenticated with check (user_id = auth.uid() and role = 'subscriber');
create policy "users leave channels" on public.channel_members for delete to authenticated using (user_id = auth.uid());

create policy "members read channel posts" on public.channel_posts for select to authenticated using (public.is_channel_member(channel_id) or exists(select 1 from public.channels c where c.id = channel_id and c.is_public));
create policy "channel owners publish" on public.channel_posts for insert to authenticated with check (
  author_id = auth.uid() and exists(select 1 from public.channels c where c.id = channel_id and c.owner_id = auth.uid())
);
create policy "authors delete channel posts" on public.channel_posts for delete to authenticated using (author_id = auth.uid());

create policy "signed in users read post reactions" on public.post_reactions for select to authenticated using (true);
create policy "users react as self" on public.post_reactions for insert to authenticated with check (user_id = auth.uid());
create policy "users remove own reactions" on public.post_reactions for delete to authenticated using (user_id = auth.uid());

-- Create a profile automatically when a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  desired_username text;
begin
  desired_username := coalesce(
    nullif(new.raw_user_meta_data ->> 'username',''),
    'emp_' || substr(replace(new.id::text,'-',''),1,12)
  );
  insert into public.profiles(id, username, display_name)
  values(new.id, desired_username, coalesce(nullif(new.raw_user_meta_data ->> 'display_name',''), 'EMP Space user'))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_emp_space on auth.users;
create trigger on_auth_user_created_emp_space
after insert on auth.users
for each row execute procedure public.handle_new_user();
