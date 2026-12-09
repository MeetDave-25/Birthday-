-- Run once in Supabase → SQL Editor → New query → Run.

create table if not exists public.notes (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text check (char_length(name) <= 60),
  message text not null check (char_length(message) between 1 and 2000)
);

alter table public.notes enable row level security;

-- the birthday page (anonymous) may only add notes
drop policy if exists "anyone can add a note" on public.notes;
create policy "anyone can add a note" on public.notes
  for insert to anon with check (true);

-- only a signed-in admin may read them
drop policy if exists "admin can read notes" on public.notes;
create policy "admin can read notes" on public.notes
  for select to authenticated using (true);

-- ---------------------------------------------------------------
-- Feedback form (feedback.html): seat number, name, rating, opinion
-- ---------------------------------------------------------------

create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  seat text not null check (char_length(seat) between 1 and 20),
  name text not null check (char_length(name) between 1 and 60),
  rating smallint check (rating between 1 and 5),
  opinion text not null check (char_length(opinion) between 1 and 2000)
);

alter table public.feedback enable row level security;

-- anyone with the form may only add feedback
drop policy if exists "anyone can add feedback" on public.feedback;
create policy "anyone can add feedback" on public.feedback
  for insert to anon with check (true);

-- only a signed-in admin may read it
drop policy if exists "admin can read feedback" on public.feedback;
create policy "admin can read feedback" on public.feedback
  for select to authenticated using (true);
