alter table public.profiles
  add column if not exists guided_tour_completed_at timestamptz,
  add column if not exists guided_tour_skipped_at timestamptz;

create table public.moss_reminder_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  reminders_enabled boolean not null default false,
  categories text[] not null default array['daily_task', 'yearly_goal', 'focus', 'encouragement']::text[],
  reminder_time time not null default '09:00',
  schedule_mode text not null default 'daily' check (schedule_mode in ('daily', 'weekly')),
  weekday smallint check (weekday between 0 and 6),
  quiet_start time,
  quiet_end time,
  max_per_day smallint not null default 3 check (max_per_day between 1 and 12),
  desktop_notifications_enabled boolean not null default false,
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (categories <@ array['daily_task', 'yearly_goal', 'focus', 'encouragement']::text[]),
  check ((quiet_start is null) = (quiet_end is null)),
  check ((schedule_mode = 'weekly' and weekday is not null) or (schedule_mode = 'daily' and weekday is null))
);

create table public.moss_scheduled_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null check (category in ('daily_task', 'yearly_goal', 'focus', 'encouragement')),
  title text not null check (char_length(title) between 1 and 160),
  body text not null default '' check (char_length(body) <= 500),
  reminder_at timestamptz not null,
  repeat_mode text not null default 'none' check (repeat_mode in ('none', 'daily', 'weekly', 'custom')),
  custom_interval_days smallint,
  snoozed_until timestamptz,
  last_notified_at timestamptz,
  completed_at timestamptz,
  dismissed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (repeat_mode = 'custom' and custom_interval_days between 1 and 365)
    or (repeat_mode <> 'custom' and custom_interval_days is null)
  )
);
create index moss_scheduled_reminders_due_idx
  on public.moss_scheduled_reminders (reminder_at, user_id)
  where completed_at is null and dismissed_at is null;

create table public.moss_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 2048),
  p256dh text not null,
  auth_secret text not null,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index moss_push_subscriptions_owner_idx
  on public.moss_push_subscriptions (user_id);

create table public.moss_notification_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source_type text not null check (source_type in ('goal', 'custom')),
  reminder_id uuid not null,
  category text not null check (category in ('daily_task', 'yearly_goal', 'focus', 'encouragement')),
  title text not null,
  status text not null check (status in ('pending', 'delivered', 'failed', 'skipped')),
  scheduled_for timestamptz not null,
  delivered_at timestamptz,
  error_code text,
  created_at timestamptz not null default now(),
  unique (source_type, reminder_id, scheduled_for)
);
create index moss_notification_history_owner_day_idx
  on public.moss_notification_history (user_id, created_at desc);

create trigger moss_reminder_preferences_set_updated_at
  before update on public.moss_reminder_preferences
  for each row execute function public.set_growth_updated_at();
create trigger moss_scheduled_reminders_set_updated_at
  before update on public.moss_scheduled_reminders
  for each row execute function public.set_growth_updated_at();
create trigger moss_push_subscriptions_set_updated_at
  before update on public.moss_push_subscriptions
  for each row execute function public.set_growth_updated_at();

alter table public.moss_reminder_preferences enable row level security;
alter table public.moss_scheduled_reminders enable row level security;
alter table public.moss_push_subscriptions enable row level security;
alter table public.moss_notification_history enable row level security;

create policy "Moss reminder preferences belong to their owner"
  on public.moss_reminder_preferences for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Moss scheduled reminders belong to their owner"
  on public.moss_scheduled_reminders for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Moss push subscriptions belong to their owner"
  on public.moss_push_subscriptions for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Moss notification history is visible only to its owner"
  on public.moss_notification_history for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.moss_reminder_preferences, public.moss_scheduled_reminders,
  public.moss_push_subscriptions, public.moss_notification_history
  from public, anon, authenticated;
grant select, insert, update, delete on public.moss_reminder_preferences,
  public.moss_scheduled_reminders, public.moss_push_subscriptions to authenticated;
grant select on public.moss_notification_history to authenticated;

create or replace function public.record_moss_notification(
  p_source_type text,
  p_reminder_id uuid,
  p_user_id uuid,
  p_category text,
  p_title text,
  p_scheduled_for timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.role() <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  insert into public.moss_notification_history (
    user_id, source_type, reminder_id, category, title, status, scheduled_for
  ) values (
    p_user_id, p_source_type, p_reminder_id, p_category, p_title, 'pending', p_scheduled_for
  )
  on conflict (source_type, reminder_id, scheduled_for) do update
    set status = 'pending', delivered_at = null, error_code = null
    where public.moss_notification_history.status = 'failed'
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.record_moss_notification(text, uuid, uuid, text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.record_moss_notification(text, uuid, uuid, text, text, timestamptz)
  to service_role;

create or replace function public.claim_due_moss_reminders(p_limit integer default 100)
returns table (
  id uuid,
  user_id uuid,
  category text,
  title text,
  body text,
  reminder_at timestamptz,
  repeat_mode text,
  custom_interval_days smallint,
  snoozed_until timestamptz,
  source_type text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  return query
    select r.id, r.user_id, r.category, r.title, r.body,
      coalesce(r.snoozed_until, r.reminder_at), r.repeat_mode,
      r.custom_interval_days, r.snoozed_until, 'custom'::text
    from public.moss_scheduled_reminders r
    where r.completed_at is null and r.dismissed_at is null
      and coalesce(r.snoozed_until, r.reminder_at) <= now()
      and (r.last_notified_at is null or r.last_notified_at < coalesce(r.snoozed_until, r.reminder_at))
    union all
    select r.id, r.user_id,
      case when r.kind = 'goal' then 'yearly_goal'
           when r.kind = 'milestone' then 'yearly_goal'
           when r.kind = 'deadline' then 'yearly_goal'
           else 'encouragement' end,
      r.title, '', coalesce(r.snoozed_until, r.reminder_at), r.repeat_mode,
      r.custom_interval_days::smallint, r.snoozed_until, 'goal'::text
    from public.goal_reminders r
    where r.completed_at is null
      and coalesce(r.snoozed_until, r.reminder_at) <= now()
      and (r.last_notified_at is null or r.last_notified_at < coalesce(r.snoozed_until, r.reminder_at))
    order by 6
    limit greatest(1, least(p_limit, 500));
end;
$$;
revoke all on function public.claim_due_moss_reminders(integer)
  from public, anon, authenticated;
grant execute on function public.claim_due_moss_reminders(integer) to service_role;
