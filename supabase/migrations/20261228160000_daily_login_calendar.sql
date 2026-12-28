create table public.daily_logins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  login_date date not null,
  created_at timestamptz not null default now(),
  unique (user_id, login_date)
);

create table public.daily_login_rewards (
  user_id uuid not null references auth.users (id) on delete cascade,
  reward_key text not null check (reward_key in (
    'tiny-flower',
    'garden-sprout',
    'butterfly-decoration',
    'golden-tree',
    'legendary-gardener'
  )),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, reward_key)
);

alter table public.daily_logins enable row level security;
alter table public.daily_login_rewards enable row level security;

create policy "Daily login history is visible only to its owner"
  on public.daily_logins for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Daily login rewards are visible only to their owner"
  on public.daily_login_rewards for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.daily_logins, public.daily_login_rewards from public, anon, authenticated;
grant select on public.daily_logins, public.daily_login_rewards to authenticated;

create function public.record_daily_login(p_login_date date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_total_days integer;
  v_current_streak integer;
  v_latest_date date;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_login_date is null or p_login_date < current_date - 1 or p_login_date > current_date + 1 then
    raise exception 'Login date must match the authenticated user’s local day' using errcode = '22023';
  end if;

  insert into public.daily_logins (user_id, login_date)
    values (v_user_id, p_login_date)
    on conflict (user_id, login_date) do nothing;
  if not found then
    return;
  end if;

  select count(*)::integer, max(login_date)
    into v_total_days, v_latest_date
    from public.daily_logins
    where user_id = v_user_id;

  with login_runs as (
    select
      login_date,
      login_date - (row_number() over (order by login_date))::integer as run_key
    from public.daily_logins
    where user_id = v_user_id
  ),
  run_lengths as (
    select run_key, count(*)::integer as run_length, max(login_date) as last_login
      from login_runs
      group by run_key
  )
  select
    coalesce(max(run_length) filter (where last_login = v_latest_date), 0)
    into v_current_streak
    from run_lengths;

  if v_total_days >= 3 then
    insert into public.daily_login_rewards (user_id, reward_key)
      values (v_user_id, 'tiny-flower')
      on conflict (user_id, reward_key) do nothing;
  end if;
  if v_current_streak >= 7 then
    insert into public.daily_login_rewards (user_id, reward_key)
      values (v_user_id, 'garden-sprout')
      on conflict (user_id, reward_key) do nothing;
  end if;
  if v_current_streak >= 14 then
    insert into public.daily_login_rewards (user_id, reward_key)
      values (v_user_id, 'butterfly-decoration')
      on conflict (user_id, reward_key) do nothing;
  end if;
  if v_current_streak >= 30 then
    insert into public.daily_login_rewards (user_id, reward_key)
      values (v_user_id, 'golden-tree')
      on conflict (user_id, reward_key) do nothing;
  end if;
  if v_total_days >= 100 then
    insert into public.daily_login_rewards (user_id, reward_key)
      values (v_user_id, 'legendary-gardener')
      on conflict (user_id, reward_key) do nothing;
  end if;
end;
$$;

revoke all on function public.record_daily_login(date) from public, anon;
grant execute on function public.record_daily_login(date) to authenticated;
