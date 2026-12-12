-- EMP Space Phase 1: private phone registration data and direct messaging.
-- Apply after migrations 0001 and 0002.

create table if not exists public.user_contacts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  phone text not null unique,
  created_at timestamptz not null default now()
);
alter table public.user_contacts enable row level security;
drop policy if exists "users read own private contact" on public.user_contacts;
create policy "users read own private contact" on public.user_contacts
  for select to authenticated using (user_id = auth.uid());

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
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

  if new.phone is not null and new.phone <> '' then
    insert into public.user_contacts(user_id, phone)
    values(new.id, new.phone)
    on conflict (user_id) do update set phone = excluded.phone;
  end if;
  return new;
end;
$$;

-- A single direct conversation per pair of users.
create or replace function public.create_direct_conversation(target_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  first_user uuid;
  second_user uuid;
  found_conversation uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;
  if target_user_id is null or target_user_id = current_user_id then
    raise exception 'Choose another user';
  end if;
  if not exists (select 1 from public.profiles where id = target_user_id) then
    raise exception 'User not found';
  end if;

  first_user := least(current_user_id, target_user_id);
  second_user := greatest(current_user_id, target_user_id);
  perform pg_advisory_xact_lock(hashtextextended(first_user::text || second_user::text, 0));

  select c.id into found_conversation
  from public.conversations c
  where c.kind = 'direct'
    and exists (select 1 from public.conversation_members m where m.conversation_id = c.id and m.user_id = first_user)
    and exists (select 1 from public.conversation_members m where m.conversation_id = c.id and m.user_id = second_user)
    and (select count(*) from public.conversation_members m where m.conversation_id = c.id) = 2
  limit 1;

  if found_conversation is not null then
    return found_conversation;
  end if;

  insert into public.conversations(kind, created_by)
  values ('direct', current_user_id)
  returning id into found_conversation;

  insert into public.conversation_members(conversation_id, user_id)
  values (found_conversation, first_user), (found_conversation, second_user);

  return found_conversation;
end;
$$;

revoke all on function public.create_direct_conversation(uuid) from public;
grant execute on function public.create_direct_conversation(uuid) to authenticated;

-- Allow conversation members to update only their own last-read timestamp.
drop policy if exists "members update own membership" on public.conversation_members;
create policy "members update own membership" on public.conversation_members
  for update to authenticated
  using (user_id = auth.uid() and public.is_conversation_member(conversation_id))
  with check (user_id = auth.uid() and public.is_conversation_member(conversation_id));


-- Enable Supabase Realtime for newly inserted direct messages when the publication exists.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'messages'
     ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end;
$$;
