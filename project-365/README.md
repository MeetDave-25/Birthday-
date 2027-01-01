# Project 365

A mobile-first tracker for a 365-day challenge: daily checklist, workouts, boxing, meditation, streaks,
year heatmap, analytics and a nightly review. React + TypeScript, Vite, Tailwind, Supabase, Recharts.

## Set up (about 10 minutes)

1. **Create a Supabase project just for this app** at supabase.com.
   Don't reuse the birthday site's project: its rule lets *any* signed-in user read the notes, so
   opening sign-ups for Project 365 there would expose them.
2. **Create the tables.** SQL Editor → New query → paste all of `supabase/schema.sql` → Run.
3. **Get your keys.** Project Settings → API: copy the project URL and the anon (publishable) key.
   Never use the `service_role` (secret) key.
4. **Run it locally** (Node 22 or newer):
   ```sh
   cd project-365
   cp .env.example .env     # then fill in the two values
   npm install
   npm run dev
   ```
5. **Put it online.** On Vercel: import this repository, set **Root Directory** to `project-365`, add
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment variables, and deploy.
6. **Tell Supabase your address.** Authentication → URL Configuration: set Site URL to the deployed address
   and add it to Redirect URLs, so confirmation and password reset links come back to the app.
7. Create your account in the app. If it's only for you, then turn off new sign-ups in
   Authentication → Sign In / Providers.

On Android, open the site in Chrome and choose **Add to Home screen**.

## How things are counted

| Number | Rule |
|---|---|
| Complete day | Every priority (starred) habit on that day's list is ticked. With no starred habits, all of them. |
| Streak | Complete days in a row. Rest days neither add nor break. Today can't break it until it's over. |
| Discipline score | Progress toward each target, 0 to 100. Priority habits count double. |
| Annual progress | Complete days ÷ 365. |
| Weekly and monthly completion | Average share of habits ticked per day. Missed days are 0%; rest days are left out. |
| Workout session | A day with at least one exercise logged. |
| Personal record | Highest amount in one day. Best single set is shown separately. |
| Timed exercise | Only entries that have a duration. Nothing is estimated. |

Different exercises are never added together. Boxing levels change only when you change them.

The first time you log anything on a day, that day's habit list, targets and priorities are saved with it.
Editing habits later never rewrites past days, and deleting a habit hides it but keeps its history.

## Reminders

Browser notifications only arrive while the app is open. Settings → **Add to my calendar** downloads
the same reminders for your phone's calendar, which ring regardless. After changing a time, import it again.

## Code

- `supabase/schema.sql`: tables, Row Level Security, and the functions that save data atomically
- `src/lib/stats.ts`: every statistic, as plain functions (`npm test`)
- `src/lib/store.tsx`: loading, saving, and undoing failed saves
- `src/pages`: one file per screen
