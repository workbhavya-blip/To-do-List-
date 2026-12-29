-- Focus Clock & Distraction Control tables with Row Level Security

create table if not exists public.focus_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  default_focus_min smallint not null default 25 check (default_focus_min between 1 and 180),
  default_break_min smallint not null default 5 check (default_break_min between 1 and 180),
  distracting_apps text[] not null default array[]::text[],
  sound_enabled boolean not null default true,
  track_distractions boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.focus_task_configs (
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id text not null check (char_length(task_id) between 1 and 120),
  estimated_completion_min smallint check (estimated_completion_min between 1 and 720),
  focus_duration_min smallint not null default 25 check (focus_duration_min between 1 and 180),
  break_duration_min smallint not null default 5 check (break_duration_min between 1 and 180),
  distracting_apps text[] not null default array[]::text[],
  deadline_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, task_id)
);

create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id text check (task_id is null or char_length(task_id) between 1 and 120),
  task_title text not null default '' check (char_length(task_title) <= 200),
  mode text not null default 'focus' check (mode in ('focus', 'break')),
  planned_duration_ms bigint not null check (planned_duration_ms > 0),
  actual_duration_ms bigint not null default 0 check (actual_duration_ms >= 0),
  break_duration_ms bigint not null default 0 check (break_duration_ms >= 0),
  distracting_apps text[] not null default array[]::text[],
  completed_task boolean not null default false,
  attempted_distractions integer not null default 0 check (attempted_distractions >= 0),
  platform_mode text not null default 'web' check (platform_mode in ('web', 'android', 'ios')),
  status text not null default 'completed' check (status in ('completed', 'ended_early', 'emergency_unlock')),
  started_at timestamptz,
  ended_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists focus_sessions_owner_ended_idx
  on public.focus_sessions (user_id, ended_at desc);
create index if not exists focus_sessions_owner_task_idx
  on public.focus_sessions (user_id, task_id)
  where task_id is not null;

create trigger focus_preferences_set_updated_at
  before update on public.focus_preferences
  for each row execute function public.set_growth_updated_at();

create trigger focus_task_configs_set_updated_at
  before update on public.focus_task_configs
  for each row execute function public.set_growth_updated_at();

alter table public.focus_preferences enable row level security;
alter table public.focus_task_configs enable row level security;
alter table public.focus_sessions enable row level security;

create policy "Focus preferences belong to their owner"
  on public.focus_preferences for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Focus task configs belong to their owner"
  on public.focus_task_configs for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Focus sessions belong to their owner"
  on public.focus_sessions for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.focus_preferences, public.focus_task_configs, public.focus_sessions
  from public, anon, authenticated;

grant select, insert, update, delete on public.focus_preferences,
  public.focus_task_configs, public.focus_sessions to authenticated;
