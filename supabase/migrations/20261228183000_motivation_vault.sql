create table public.motivation_videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  storage_path text not null,
  title text not null check (char_length(title) between 1 and 160),
  description text not null default '' check (char_length(description) <= 2000),
  personal_note text not null default '' check (char_length(personal_note) <= 4000),
  open_when text not null default '' check (char_length(open_when) <= 240),
  category text not null check (category in (
    'family',
    'future_self',
    'friends_mentors',
    'personal_memories',
    'special_moments'
  )),
  is_favorite boolean not null default false,
  content_type text not null check (content_type in (
    'video/mp4',
    'video/quicktime',
    'video/webm',
    'video/ogg'
  )),
  file_size bigint not null check (file_size between 1 and 262144000),
  original_filename text not null check (char_length(original_filename) between 1 and 255),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, storage_path),
  check (storage_path ~ ('^' || user_id::text || '/[a-f0-9-]{36}[.](mp4|mov|webm|ogv|ogg)$')),
  check (
    (content_type = 'video/mp4' and storage_path ~ '[.]mp4$')
    or (content_type = 'video/quicktime' and storage_path ~ '[.]mov$')
    or (content_type = 'video/webm' and storage_path ~ '[.]webm$')
    or (content_type = 'video/ogg' and storage_path ~ '[.](ogv|ogg)$')
  )
);

create index motivation_videos_owner_created_idx
  on public.motivation_videos (user_id, created_at desc);
create index motivation_videos_owner_category_idx
  on public.motivation_videos (user_id, category, created_at desc);
create index motivation_videos_owner_favorites_idx
  on public.motivation_videos (user_id, created_at desc)
  where is_favorite;

create trigger motivation_videos_set_updated_at
  before update on public.motivation_videos
  for each row execute function public.set_growth_updated_at();

alter table public.motivation_videos enable row level security;

create policy "Motivation videos belong to their owner"
  on public.motivation_videos for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.motivation_videos from public, anon, authenticated;
grant select, insert, update, delete on public.motivation_videos to authenticated;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'motivation-vault',
  'motivation-vault',
  false,
  262144000,
  array['video/mp4', 'video/quicktime', 'video/webm', 'video/ogg']::text[]
)
on conflict (id) do update
  set name = excluded.name,
      public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "Motivation vault objects are readable only by their owner"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'motivation-vault'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 1
  );

create policy "Motivation vault objects can be uploaded only by their owner"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'motivation-vault'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 1
  );

create policy "Motivation vault objects can be updated only by their owner"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'motivation-vault'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 1
  )
  with check (
    bucket_id = 'motivation-vault'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 1
  );

create policy "Motivation vault objects can be deleted only by their owner"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'motivation-vault'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 1
  );
