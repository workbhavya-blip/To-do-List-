alter table public.bloomlist_user_state
  drop constraint if exists bloomlist_user_state_state_key_check;

alter table public.bloomlist_user_state
  add constraint bloomlist_user_state_state_key_check check (state_key in (
    'get-it-done.tasks.v1',
    'get-it-done.settings.v1',
    'notify.brain-dump.v1',
    'notify.forest.v1',
    'bloomlist.focus.v1',
    'bloomlist.achievements.v1',
    'bloomlist.companion.v1',
    'bloomlist.growth-outbox.v1'
  ));

drop function if exists public.save_own_bloomlist_state(uuid, text, jsonb);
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
    'bloomlist.companion.v1',
    'bloomlist.growth-outbox.v1'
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

drop function if exists public.import_own_bloomlist_state(uuid, jsonb);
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
      'bloomlist.companion.v1',
      'bloomlist.growth-outbox.v1'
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

create table public.daily_journals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  journal_date date not null,
  reflection text not null default '' check (char_length(reflection) <= 10000),
  learned text not null default '' check (char_length(learned) <= 5000),
  went_well text not null default '' check (char_length(went_well) <= 5000),
  improve text not null default '' check (char_length(improve) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, journal_date)
);

create table public.daily_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source_key text not null check (char_length(source_key) between 1 and 200),
  activity_type text not null check (activity_type in (
    'task_completed',
    'subtask_completed',
    'focus_session',
    'xp_earned',
    'fruit_collected',
    'achievement_unlocked',
    'brain_dump_captured',
    'goal_milestone_completed',
    'yearly_goal_completed',
    'manual'
  )),
  local_date date not null,
  occurred_at timestamptz not null,
  title text not null check (char_length(title) between 1 and 240),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  created_at timestamptz not null default now(),
  unique (user_id, source_key)
);
create index daily_activity_user_date_idx
  on public.daily_activity (user_id, local_date, occurred_at);

create table public.yearly_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  target_year integer not null check (target_year between 1900 and 9999),
  title text not null check (char_length(title) between 1 and 160),
  description text not null default '' check (char_length(description) <= 5000),
  category text not null default 'other' check (category in (
    'academic', 'career', 'personal', 'skills', 'health', 'other'
  )),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  target_date date,
  progress integer not null default 0 check (progress between 0 and 100),
  status text not null default 'active' check (status in ('active', 'completed', 'archived')),
  completed_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index yearly_goals_user_year_idx
  on public.yearly_goals (user_id, target_year, status, priority);

create table public.goal_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid not null,
  title text not null check (char_length(title) between 1 and 160),
  description text not null default '' check (char_length(description) <= 2000),
  target_date date,
  completed boolean not null default false,
  completed_at timestamptz,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (id, goal_id, user_id),
  foreign key (goal_id, user_id)
    references public.yearly_goals (id, user_id) on delete cascade
);
create index goal_milestones_goal_position_idx
  on public.goal_milestones (user_id, goal_id, position, created_at);

create table public.goal_progress_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid not null,
  progress integer not null check (progress between 0 and 100),
  recorded_at timestamptz not null default now(),
  foreign key (goal_id, user_id)
    references public.yearly_goals (id, user_id) on delete cascade
);
create index goal_progress_history_goal_time_idx
  on public.goal_progress_history (user_id, goal_id, recorded_at desc);

create table public.goal_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid,
  milestone_id uuid,
  kind text not null default 'goal' check (kind in ('goal', 'milestone', 'deadline', 'custom')),
  title text not null check (char_length(title) between 1 and 160),
  reminder_at timestamptz not null,
  repeat_mode text not null default 'none' check (repeat_mode in ('none', 'daily', 'weekly', 'custom')),
  custom_interval_days integer,
  snoozed_until timestamptz,
  last_notified_at timestamptz,
  last_completed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (repeat_mode = 'custom' and custom_interval_days is not null and custom_interval_days between 1 and 365)
    or (repeat_mode <> 'custom' and custom_interval_days is null)
  ),
  check (milestone_id is null or goal_id is not null),
  foreign key (goal_id, user_id)
    references public.yearly_goals (id, user_id) on delete cascade,
  foreign key (milestone_id, goal_id, user_id)
    references public.goal_milestones (id, goal_id, user_id) on delete cascade
);
create index goal_reminders_user_schedule_idx
  on public.goal_reminders (user_id, reminder_at)
  where completed_at is null;

create function public.set_growth_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger daily_journals_set_updated_at
  before update on public.daily_journals
  for each row execute function public.set_growth_updated_at();
create trigger yearly_goals_set_updated_at
  before update on public.yearly_goals
  for each row execute function public.set_growth_updated_at();
create trigger goal_milestones_set_updated_at
  before update on public.goal_milestones
  for each row execute function public.set_growth_updated_at();
create trigger goal_reminders_set_updated_at
  before update on public.goal_reminders
  for each row execute function public.set_growth_updated_at();

create function public.record_goal_progress()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.progress is distinct from old.progress then
    insert into public.goal_progress_history (user_id, goal_id, progress)
      values (new.user_id, new.id, new.progress);
  end if;
  return new;
end;
$$;
revoke all on function public.record_goal_progress() from public, anon, authenticated;
create trigger yearly_goals_record_progress
  after insert or update of progress on public.yearly_goals
  for each row execute function public.record_goal_progress();

create function public.record_own_daily_activity(
  p_source_key text,
  p_activity_type text,
  p_local_date date,
  p_occurred_at timestamptz,
  p_title text,
  p_payload jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_source_key is null or char_length(p_source_key) not between 1 and 200
      or p_activity_type is null or p_activity_type not in (
        'task_completed', 'subtask_completed', 'focus_session', 'xp_earned',
        'fruit_collected', 'achievement_unlocked', 'brain_dump_captured',
        'goal_milestone_completed', 'yearly_goal_completed', 'manual'
      )
      or p_local_date is null or p_occurred_at is null
      or p_title is null or char_length(p_title) not between 1 and 240
      or p_payload is null or jsonb_typeof(p_payload) is distinct from 'object' then
    raise exception 'Invalid daily activity' using errcode = '22023';
  end if;

  insert into public.daily_activity (
    user_id, source_key, activity_type, local_date, occurred_at, title, payload
  ) values (
    v_user_id, p_source_key, p_activity_type, p_local_date, p_occurred_at, p_title, p_payload
  )
  on conflict (user_id, source_key) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id
      from public.daily_activity
      where user_id = v_user_id and source_key = p_source_key;
  end if;
  return v_id;
end;
$$;
revoke all on function public.record_own_daily_activity(text, text, date, timestamptz, text, jsonb) from public, anon;
grant execute on function public.record_own_daily_activity(text, text, date, timestamptz, text, jsonb) to authenticated;

create function public.delete_own_manual_activity(p_activity_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  delete from public.daily_activity
    where id = p_activity_id
      and user_id = auth.uid()
      and activity_type = 'manual';
  if not found then
    raise exception 'Manual activity was not found' using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.delete_own_manual_activity(uuid) from public, anon;
grant execute on function public.delete_own_manual_activity(uuid) to authenticated;

alter table public.daily_journals enable row level security;
alter table public.daily_activity enable row level security;
alter table public.yearly_goals enable row level security;
alter table public.goal_milestones enable row level security;
alter table public.goal_progress_history enable row level security;
alter table public.goal_reminders enable row level security;

create policy "Daily journals belong to their owner"
  on public.daily_journals for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Daily activity is visible only to its owner"
  on public.daily_activity for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Yearly goals belong to their owner"
  on public.yearly_goals for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Goal milestones belong to their owner"
  on public.goal_milestones for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Goal progress is visible only to its owner"
  on public.goal_progress_history for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Goal reminders belong to their owner"
  on public.goal_reminders for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.daily_journals, public.daily_activity, public.yearly_goals,
  public.goal_milestones, public.goal_progress_history, public.goal_reminders
  from public, anon, authenticated;
grant select, insert, update, delete on public.daily_journals,
  public.yearly_goals, public.goal_milestones, public.goal_reminders to authenticated;
grant select on public.daily_activity, public.goal_progress_history to authenticated;
