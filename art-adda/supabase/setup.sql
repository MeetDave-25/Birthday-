-- Art Adda registrations. Run once in Supabase → SQL Editor → New query → Run.

create table if not exists public.adda_registrations (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 60),
  phone text not null check (char_length(phone) between 10 and 20),
  class_name text not null check (char_length(class_name) between 1 and 60),
  role text not null check (role in ('teach', 'learn', 'both')),
  teach text[] not null default '{}' check (char_length(array_to_string(teach, ',')) <= 300),
  teach_other text check (char_length(teach_other) <= 80),
  plan text check (char_length(plan) <= 400),
  seats int check (seats between 1 and 50),
  needs text check (char_length(needs) <= 200),
  learn text[] not null default '{}' check (char_length(array_to_string(learn, ',')) <= 300),
  learn_other text check (char_length(learn_other) <= 80),
  notes text check (char_length(notes) <= 400)
);

alter table public.adda_registrations enable row level security;

revoke all on public.adda_registrations from anon, authenticated;
grant insert (name, phone, class_name, role, teach, teach_other, plan, seats, needs, learn, learn_other, notes) on public.adda_registrations to anon;
grant select on public.adda_registrations to authenticated;

-- the website (anonymous) may only add a sign-up
drop policy if exists "anyone can sign up" on public.adda_registrations;
create policy "anyone can sign up" on public.adda_registrations
  for insert to anon with check (true);

-- only a signed-in host may read them
drop policy if exists "host can read sign-ups" on public.adda_registrations;
create policy "host can read sign-ups" on public.adda_registrations
  for select to authenticated using (true);
