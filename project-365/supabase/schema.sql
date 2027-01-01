-- PROJECT 365 database.
-- Run once: Supabase → SQL Editor → New query → paste all of this → Run.
-- It runs as one transaction: if any part fails, nothing is changed.

begin;

-- ───────────────────────── tables ─────────────────────────

create table public.profiles (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.user_settings (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  start_date date not null,
  timezone   text not null,
  reminders  jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Habits. Never hard-deleted by the app: removing one sets archived_at, so history keeps its name.
create table public.activities (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 80),
  category    text not null check (category in ('fitness', 'boxing', 'mental', 'development')),
  -- which tracker its amounts feed
  tracker     text not null default 'general'
              check (tracker in ('exercise', 'boxing', 'meditation', 'breathing', 'general')),
  skill       text check (char_length(skill) <= 60), -- boxing skill, e.g. 'Jab'
  unit        text not null check (unit in ('reps', 'minutes', 'seconds', 'sets', 'pages', 'times')),
  target_qty  numeric not null check (target_qty > 0 and target_qty <= 100000),
  is_priority boolean not null default false,
  sort_order  integer not null default 0,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, id),
  check (tracker not in ('boxing', 'meditation', 'breathing') or unit = 'minutes'),
  check (tracker <> 'boxing' or skill is not null)
);

-- One row per habit per day. Target, unit and priority are copied in when the day is first
-- touched, so changing a habit later never rewrites how a past day was judged.
create table public.daily_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  activity_id uuid not null,
  log_date    date not null,
  target_qty  numeric not null check (target_qty > 0),
  unit        text not null,
  is_priority boolean not null,
  actual_qty  numeric check (actual_qty >= 0 and actual_qty <= 100000),
  completed   boolean not null default false,
  notes       text check (char_length(notes) <= 2000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, activity_id, log_date),
  foreign key (user_id, activity_id) references public.activities (user_id, id) on delete cascade
);
create index daily_logs_by_date on public.daily_logs (user_id, log_date, activity_id);

-- The three record tables hold tracker detail for a daily_logs row (same user, habit and date).
-- Session notes live on that daily_logs row.
create table public.exercise_records (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  activity_id      uuid not null,
  record_date      date not null,
  reps             numeric check (reps >= 0),             -- day total, for reps exercises
  sets             integer check (sets >= 0),
  set_values       numeric[],                             -- amount per set, in the habit's unit
  duration_seconds numeric check (duration_seconds >= 0), -- null when not timed
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (user_id, activity_id, record_date),
  foreign key (user_id, activity_id, record_date)
    references public.daily_logs (user_id, activity_id, log_date) on delete cascade
);

create table public.boxing_records (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  activity_id uuid not null,
  record_date date not null,
  skill       text not null,
  minutes     numeric not null default 0 check (minutes >= 0),
  confidence  smallint check (confidence between 1 and 10),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, activity_id, record_date),
  foreign key (user_id, activity_id, record_date)
    references public.daily_logs (user_id, activity_id, log_date) on delete cascade
);

create table public.meditation_records (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  activity_id uuid not null,
  record_date date not null,
  kind        text not null check (kind in ('meditation', 'breathing')),
  minutes     numeric not null check (minutes > 0),
  sessions    integer not null default 1 check (sessions >= 1),
  set_values  numeric[],                                  -- minutes per session
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, activity_id, record_date),
  foreign key (user_id, activity_id, record_date)
    references public.daily_logs (user_id, activity_id, log_date) on delete cascade
);

-- Skill levels, append-only. Rows are added only when you choose a level yourself.
create table public.boxing_levels (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  skill      text not null check (char_length(skill) between 1 and 60),
  level      text not null check (level in ('beginner', 'foundation', 'intermediate', 'advanced')),
  set_on     date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index boxing_levels_by_user on public.boxing_levels (user_id, created_at);

create table public.daily_reviews (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  review_date  date not null,
  accomplished text check (char_length(accomplished) <= 5000),
  missed       text check (char_length(missed) <= 5000),
  learned      text check (char_length(learned) <= 5000),
  feeling      text check (char_length(feeling) <= 5000),
  improve      text check (char_length(improve) <= 5000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, review_date)
);

create table public.rest_days (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  rest_date  date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, rest_date)
);

-- ───────────── security, grants and updated_at, same for every table ─────────────

create function public.p365_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','user_settings','activities','daily_logs','exercise_records',
    'boxing_records','meditation_records','boxing_levels','daily_reviews','rest_days'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own rows only" on public.%I for all to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create trigger touch before update on public.%I
      for each row execute function public.p365_touch()', t);
  end loop;
end $$;

-- ───────────────────────── functions ─────────────────────────
-- All run as the signed-in user, so Row Level Security applies inside them too.

-- Everything recorded on one day.
create function public.get_day(p_date date) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'daily_logs', coalesce((select jsonb_agg(to_jsonb(l)) from public.daily_logs l
      where l.user_id = auth.uid() and l.log_date = p_date), '[]'),
    'exercise_records', coalesce((select jsonb_agg(to_jsonb(r)) from public.exercise_records r
      where r.user_id = auth.uid() and r.record_date = p_date), '[]'),
    'boxing_records', coalesce((select jsonb_agg(to_jsonb(r)) from public.boxing_records r
      where r.user_id = auth.uid() and r.record_date = p_date), '[]'),
    'meditation_records', coalesce((select jsonb_agg(to_jsonb(r)) from public.meditation_records r
      where r.user_id = auth.uid() and r.record_date = p_date), '[]'));
$$;

-- Save one habit on one day, plus its tracker record, atomically.
-- p_details = null keeps existing sets/duration/confidence (a plain tick).
create function public.log_entry(
  p_date date, p_activity uuid, p_actual numeric, p_completed boolean,
  p_notes text default null, p_details jsonb default null
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_cfg public.user_settings;
  v_act public.activities;
  v_unit text;
  v_sets numeric[];
  v_duration numeric;
  v_confidence smallint;
begin
  select * into v_cfg from public.user_settings where user_id = v_uid;
  if not found then raise exception 'Set up your challenge first.'; end if;
  if p_date < v_cfg.start_date or p_date > v_cfg.start_date + 364 then
    raise exception 'That date is outside your 365 days.';
  end if;
  if p_date > (now() at time zone v_cfg.timezone)::date then
    raise exception 'You cannot log a future day.';
  end if;
  select * into v_act from public.activities where id = p_activity and user_id = v_uid;
  if not found then raise exception 'That habit no longer exists.'; end if;

  -- First entry of the day: snapshot the whole checklist, so what was not done is on record too.
  if not exists (select 1 from public.daily_logs where user_id = v_uid and log_date = p_date) then
    insert into public.daily_logs (user_id, activity_id, log_date, target_qty, unit, is_priority)
    select v_uid, id, p_date, target_qty, unit, is_priority
    from public.activities where user_id = v_uid and archived_at is null
    on conflict (user_id, activity_id, log_date) do nothing;
  end if;

  insert into public.daily_logs as l (user_id, activity_id, log_date, target_qty, unit, is_priority,
    actual_qty, completed, notes)
  values (v_uid, p_activity, p_date, v_act.target_qty, v_act.unit, v_act.is_priority,
    p_actual, p_completed, nullif(btrim(p_notes), ''))
  on conflict (user_id, activity_id, log_date) do update
    set actual_qty = excluded.actual_qty, completed = excluded.completed, notes = excluded.notes
  returning l.unit into v_unit;

  if p_details is not null then
    select array_agg(x::numeric order by n) into v_sets
      from jsonb_array_elements_text(
        case when jsonb_typeof(p_details -> 'set_values') = 'array'
             then p_details -> 'set_values' else '[]'::jsonb end) with ordinality e(x, n);
    v_duration := (p_details ->> 'duration_seconds')::numeric;
    v_confidence := (p_details ->> 'confidence')::smallint;
  elsif v_act.tracker = 'exercise' then
    select set_values, duration_seconds into v_sets, v_duration from public.exercise_records
      where user_id = v_uid and activity_id = p_activity and record_date = p_date;
  elsif v_act.tracker = 'boxing' then
    select confidence into v_confidence from public.boxing_records
      where user_id = v_uid and activity_id = p_activity and record_date = p_date;
  elsif v_act.tracker in ('meditation', 'breathing') then
    select set_values into v_sets from public.meditation_records
      where user_id = v_uid and activity_id = p_activity and record_date = p_date;
  end if;

  -- Sets that do not add up to the saved amount are stale; drop them instead of storing a mismatch.
  if v_sets is not null and (select sum(x) from unnest(v_sets) x) is distinct from p_actual then
    v_sets := null;
  end if;

  if v_act.tracker = 'exercise' then
    if coalesce(p_actual, 0) > 0 then
      insert into public.exercise_records
        (user_id, activity_id, record_date, reps, sets, set_values, duration_seconds)
      values (v_uid, p_activity, p_date,
        case when v_unit = 'reps' then p_actual end,
        case when v_unit = 'sets' then round(p_actual)::integer else cardinality(v_sets) end,
        v_sets,
        case v_unit when 'seconds' then p_actual when 'minutes' then p_actual * 60 else v_duration end)
      on conflict (user_id, activity_id, record_date) do update
        set reps = excluded.reps, sets = excluded.sets, set_values = excluded.set_values,
            duration_seconds = excluded.duration_seconds;
    else
      delete from public.exercise_records
        where user_id = v_uid and activity_id = p_activity and record_date = p_date;
    end if;
  elsif v_act.tracker = 'boxing' then
    if coalesce(p_actual, 0) > 0 or v_confidence is not null then
      insert into public.boxing_records (user_id, activity_id, record_date, skill, minutes, confidence)
      values (v_uid, p_activity, p_date, v_act.skill, coalesce(p_actual, 0), v_confidence)
      on conflict (user_id, activity_id, record_date) do update
        set minutes = excluded.minutes, confidence = excluded.confidence;
    else
      delete from public.boxing_records
        where user_id = v_uid and activity_id = p_activity and record_date = p_date;
    end if;
  elsif v_act.tracker in ('meditation', 'breathing') then
    if coalesce(p_actual, 0) > 0 then
      insert into public.meditation_records
        (user_id, activity_id, record_date, kind, minutes, sessions, set_values)
      values (v_uid, p_activity, p_date, v_act.tracker, p_actual, coalesce(cardinality(v_sets), 1), v_sets)
      on conflict (user_id, activity_id, record_date) do update
        set minutes = excluded.minutes, sessions = excluded.sessions, set_values = excluded.set_values;
    else
      delete from public.meditation_records
        where user_id = v_uid and activity_id = p_activity and record_date = p_date;
    end if;
  end if;

  return public.get_day(p_date);
end $$;

-- After habits are edited, bring today's checklist in line. Earlier days are never touched.
create function public.sync_today() returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_today date;
begin
  select (now() at time zone timezone)::date into v_today from public.user_settings where user_id = v_uid;
  if exists (select 1 from public.daily_logs where user_id = v_uid and log_date = v_today) then
    insert into public.daily_logs (user_id, activity_id, log_date, target_qty, unit, is_priority)
    select v_uid, id, v_today, target_qty, unit, is_priority
    from public.activities where user_id = v_uid and archived_at is null
    on conflict (user_id, activity_id, log_date) do update
      set target_qty = excluded.target_qty, is_priority = excluded.is_priority;
    delete from public.daily_logs l using public.activities a
    where l.user_id = v_uid and l.log_date = v_today and a.id = l.activity_id
      and a.archived_at is not null and not l.completed and coalesce(l.actual_qty, 0) = 0
      and l.notes is null;
  end if;
  return public.get_day(v_today);
end $$;

create function public.reorder_activities(p_ids uuid[]) returns void
language sql set search_path = '' as $$
  update public.activities a set sort_order = o.n
  from unnest(p_ids) with ordinality o(id, n)
  where a.id = o.id and a.user_id = auth.uid();
$$;

-- First run: save settings and add the starter habits (only if there are none yet).
create function public.setup_challenge(
  p_name text, p_start date, p_timezone text, p_activities jsonb
) returns void
language plpgsql set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  perform now() at time zone p_timezone; -- rejects an unknown timezone
  insert into public.profiles (user_id, display_name) values (v_uid, nullif(btrim(p_name), ''))
    on conflict (user_id) do update set display_name = excluded.display_name;
  insert into public.user_settings (user_id, start_date, timezone) values (v_uid, p_start, p_timezone)
    on conflict (user_id) do update set start_date = excluded.start_date, timezone = excluded.timezone;
  if not exists (select 1 from public.activities where user_id = v_uid) then
    insert into public.activities
      (user_id, name, category, tracker, skill, unit, target_qty, is_priority, sort_order)
    select v_uid, a.name, a.category, a.tracker, a.skill, a.unit, a.target_qty, a.is_priority, a.sort_order
    from jsonb_to_recordset(p_activities) as a(name text, category text, tracker text, skill text,
      unit text, target_qty numeric, is_priority boolean, sort_order integer);
  end if;
end $$;

-- Replace all of the signed-in user's data with a backup. One transaction: it fully works or
-- changes nothing. Habits get new ids, so a backup can also be restored into another account.
create function public.restore_backup(p_backup jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  d jsonb := p_backup -> 'data';
  m jsonb;
begin
  if p_backup ->> 'app' is distinct from 'project-365' or (p_backup ->> 'version') is distinct from '1' then
    raise exception 'This is not a Project 365 backup file.';
  end if;
  if jsonb_array_length(d -> 'user_settings') is distinct from 1 then
    raise exception 'The backup has no challenge settings.';
  end if;

  delete from public.activities where user_id = v_uid; -- cascades to logs and records
  delete from public.boxing_levels where user_id = v_uid;
  delete from public.daily_reviews where user_id = v_uid;
  delete from public.rest_days where user_id = v_uid;
  delete from public.user_settings where user_id = v_uid;
  delete from public.profiles where user_id = v_uid;

  select coalesce(jsonb_object_agg(x ->> 'id', gen_random_uuid()), '{}') into m
    from jsonb_array_elements(d -> 'activities') x;

  insert into public.profiles (user_id, display_name, created_at)
    select v_uid, r.display_name, coalesce(r.created_at, now())
    from jsonb_populate_recordset(null::public.profiles, d -> 'profiles') r;
  insert into public.user_settings (user_id, start_date, timezone, reminders, created_at)
    select v_uid, r.start_date, r.timezone, coalesce(r.reminders, '{}'), coalesce(r.created_at, now())
    from jsonb_populate_recordset(null::public.user_settings, d -> 'user_settings') r;
  perform now() at time zone timezone from public.user_settings where user_id = v_uid;
  insert into public.activities (id, user_id, name, category, tracker, skill, unit, target_qty,
      is_priority, sort_order, archived_at, created_at)
    select (m ->> r.id::text)::uuid, v_uid, r.name, r.category, r.tracker, r.skill, r.unit, r.target_qty,
      r.is_priority, r.sort_order, r.archived_at, coalesce(r.created_at, now())
    from jsonb_populate_recordset(null::public.activities, d -> 'activities') r;
  insert into public.daily_logs (user_id, activity_id, log_date, target_qty, unit, is_priority,
      actual_qty, completed, notes, created_at)
    select v_uid, (m ->> r.activity_id::text)::uuid, r.log_date, r.target_qty, r.unit, r.is_priority,
      r.actual_qty, r.completed, r.notes, coalesce(r.created_at, now())
    from jsonb_populate_recordset(null::public.daily_logs, d -> 'daily_logs') r;
  insert into public.exercise_records (user_id, activity_id, record_date, reps, sets, set_values,
      duration_seconds, created_at)
    select v_uid, (m ->> r.activity_id::text)::uuid, r.record_date, r.reps, r.sets, r.set_values,
      r.duration_seconds, coalesce(r.created_at, now())
    from jsonb_populate_recordset(null::public.exercise_records, d -> 'exercise_records') r;
  insert into public.boxing_records (user_id, activity_id, record_date, skill, minutes, confidence, created_at)
    select v_uid, (m ->> r.activity_id::text)::uuid, r.record_date, r.skill, r.minutes, r.confidence,
      coalesce(r.created_at, now())
    from jsonb_populate_recordset(null::public.boxing_records, d -> 'boxing_records') r;
  insert into public.meditation_records (user_id, activity_id, record_date, kind, minutes, sessions,
      set_values, created_at)
    select v_uid, (m ->> r.activity_id::text)::uuid, r.record_date, r.kind, r.minutes, r.sessions,
      r.set_values, coalesce(r.created_at, now())
    from jsonb_populate_recordset(null::public.meditation_records, d -> 'meditation_records') r;
  insert into public.boxing_levels (user_id, skill, level, set_on, created_at)
    select v_uid, r.skill, r.level, r.set_on, coalesce(r.created_at, now())
    from jsonb_populate_recordset(null::public.boxing_levels, d -> 'boxing_levels') r;
  insert into public.daily_reviews (user_id, review_date, accomplished, missed, learned, feeling, improve, created_at)
    select v_uid, r.review_date, r.accomplished, r.missed, r.learned, r.feeling, r.improve,
      coalesce(r.created_at, now())
    from jsonb_populate_recordset(null::public.daily_reviews, d -> 'daily_reviews') r;
  insert into public.rest_days (user_id, rest_date, created_at)
    select v_uid, r.rest_date, coalesce(r.created_at, now())
    from jsonb_populate_recordset(null::public.rest_days, d -> 'rest_days') r;
end $$;

do $$
declare f text;
begin
  foreach f in array array['get_day(date)', 'log_entry(date,uuid,numeric,boolean,text,jsonb)', 'sync_today()',
    'reorder_activities(uuid[])', 'setup_challenge(text,date,text,jsonb)', 'restore_backup(jsonb)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
