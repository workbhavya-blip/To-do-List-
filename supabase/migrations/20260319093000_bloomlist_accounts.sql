create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'My garden friend'
    check (char_length(display_name) between 1 and 80),
  avatar_path text check (
    avatar_path is null or
    avatar_path ~ ('^' || id::text || '/[a-f0-9-]+[.](jpg|png|webp)$')
  ),
  preferences jsonb not null default '{"reduceMotion":false,"achievementCelebrations":true}'::jsonb,
  onboarding_completed_at timestamptz,
  legacy_import_status text not null default 'pending'
    check (legacy_import_status in ('pending', 'imported', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bloomlist_user_state (
  user_id uuid not null references public.profiles (id) on delete cascade,
  state_key text not null check (state_key in (
    'get-it-done.tasks.v1',
    'get-it-done.settings.v1',
    'notify.brain-dump.v1',
    'notify.forest.v1',
    'bloomlist.focus.v1',
    'bloomlist.achievements.v1',
    'bloomlist.companion.v1'
  )),
  state_value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, state_key)
);

alter table public.profiles enable row level security;
alter table public.bloomlist_user_state enable row level security;

create policy "Profiles are visible only to their owner"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "Profiles are editable only by their owner"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "BloomList state is visible only to its owner"
  on public.bloomlist_user_state for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "BloomList state can be inserted only by its owner"
  on public.bloomlist_user_state for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "BloomList state can be updated only by its owner"
  on public.bloomlist_user_state for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "BloomList state can be deleted only by its owner"
  on public.bloomlist_user_state for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.profiles, public.bloomlist_user_state from public, anon;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.bloomlist_user_state to authenticated;

drop function if exists public.save_own_bloomlist_state(text, jsonb);

create function public.save_own_bloomlist_state(p_user_id uuid, p_key text, p_value jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_user_id then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_key is null or p_key <> all (array[
    'get-it-done.tasks.v1',
    'get-it-done.settings.v1',
    'notify.brain-dump.v1',
    'notify.forest.v1',
    'bloomlist.focus.v1',
    'bloomlist.achievements.v1',
    'bloomlist.companion.v1'
  ]) then
    raise exception 'Unsupported BloomList state key' using errcode = '22023';
  end if;

  if p_value is null or p_value = 'null'::jsonb then
    delete from public.bloomlist_user_state
      where user_id = auth.uid() and state_key = p_key;
    return;
  end if;

  insert into public.bloomlist_user_state (user_id, state_key, state_value, updated_at)
    values (auth.uid(), p_key, p_value, now())
    on conflict (user_id, state_key) do update
      set state_value = excluded.state_value,
          updated_at = now();
end;
$$;

revoke all on function public.save_own_bloomlist_state(uuid, text, jsonb) from public, anon;
grant execute on function public.save_own_bloomlist_state(uuid, text, jsonb) to authenticated;

create function public.import_own_bloomlist_state(p_user_id uuid, p_state jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  item record;
begin
  if auth.uid() is null or auth.uid() is distinct from p_user_id then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_state) is distinct from 'object' then
    raise exception 'Import data must be an object' using errcode = '22023';
  end if;

  update public.profiles
    set legacy_import_status = 'imported'
    where id = auth.uid() and legacy_import_status = 'pending';
  if not found then
    raise exception 'Legacy import has already been completed' using errcode = '22023';
  end if;

  for item in select key, value from jsonb_each(p_state) loop
    if item.key <> all (array[
      'get-it-done.tasks.v1',
      'get-it-done.settings.v1',
      'notify.brain-dump.v1',
      'notify.forest.v1',
      'bloomlist.focus.v1',
      'bloomlist.achievements.v1',
      'bloomlist.companion.v1'
    ]) then
      raise exception 'Unsupported BloomList state key' using errcode = '22023';
    end if;

    insert into public.bloomlist_user_state (user_id, state_key, state_value, updated_at)
      values (auth.uid(), item.key, item.value, now())
      on conflict (user_id, state_key) do update
        set state_value = excluded.state_value,
            updated_at = now();
  end loop;
end;
$$;

revoke all on function public.import_own_bloomlist_state(uuid, jsonb) from public, anon;
grant execute on function public.import_own_bloomlist_state(uuid, jsonb) to authenticated;

create or replace function public.create_bloomlist_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
    values (
      new.id,
      coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), 'My garden friend')
    )
    on conflict (id) do nothing;

  insert into public.bloomlist_user_state (user_id, state_key, state_value)
    values (
      new.id,
      'notify.forest.v1',
      '{
        "creditedTaskIds": [],
        "currentTreeProgress": 0,
        "trees": [],
        "fruitBalance": 0,
        "fruitsCollectedTotal": 0,
        "fruitCollections": [],
        "ownedWardrobeItems": ["flower-crown", "pink-sweater"],
        "ownedThemes": ["pink"],
        "selectedTheme": "pink",
        "ownedDecorations": [],
        "selectedDecoration": "",
        "ownedTreeSpecies": ["classic"],
        "selectedTreeSpecies": "classic",
        "ownedAccessories": ["flower-crown"],
        "selectedAccessory": "",
        "animationsEnabled": true
      }'::jsonb
    )
    on conflict (user_id, state_key) do nothing;

  return new;
end;
$$;

revoke all on function public.create_bloomlist_profile_for_new_user() from public, anon, authenticated;
grant execute on function public.create_bloomlist_profile_for_new_user() to supabase_auth_admin;

drop trigger if exists on_auth_user_created_bloomlist on auth.users;
create trigger on_auth_user_created_bloomlist
  after insert on auth.users
  for each row execute function public.create_bloomlist_profile_for_new_user();

insert into public.profiles (id, display_name)
  select id, coalesce(nullif(btrim(raw_user_meta_data ->> 'full_name'), ''), 'My garden friend')
  from auth.users
  on conflict (id) do nothing;

insert into public.bloomlist_user_state (user_id, state_key, state_value)
  select id, 'notify.forest.v1', '{
    "creditedTaskIds": [],
    "currentTreeProgress": 0,
    "trees": [],
    "fruitBalance": 0,
    "fruitsCollectedTotal": 0,
    "fruitCollections": [],
    "ownedWardrobeItems": ["flower-crown", "pink-sweater"],
    "ownedThemes": ["pink"],
    "selectedTheme": "pink",
    "ownedDecorations": [],
    "selectedDecoration": "",
    "ownedTreeSpecies": ["classic"],
    "selectedTreeSpecies": "classic",
    "ownedAccessories": ["flower-crown"],
    "selectedAccessory": "",
    "animationsEnabled": true
  }'::jsonb
  from auth.users
  on conflict (user_id, state_key) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('profile-avatars', 'profile-avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do update
    set public = false,
        file_size_limit = 2097152,
        allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

create policy "Account owners can read their avatar"
  on storage.objects for select to authenticated
  using (bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));

create policy "Account owners can upload their avatar"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));

create policy "Account owners can update their avatar"
  on storage.objects for update to authenticated
  using (bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = (select auth.uid()::text))
  with check (bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));

create policy "Account owners can delete their avatar"
  on storage.objects for delete to authenticated
  using (bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));
