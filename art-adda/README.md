# Art Adda

The event website for Art Adda: students register to teach a skill, learn one, or both, and get a badge with a rangoli they drew.
Friday 1 January 2027, 2:00 PM onwards. No build step.

- `index.html`: the website
- `host.html`: for organisers. Who is teaching, who is learning, which tables still need a teacher, and a CSV download
- `event.js`: **edit this** to change the date, venue, contact, skills and schedule

## Before you share it

1. In `event.js`, fill in `venue` and `contact`, and check the `schedule` timings, which are suggestions.
2. In Supabase, open **SQL Editor → New query**, paste `../supabase/art-adda.sql` and click **Run**.
   Until this is done the form cannot save registrations.
3. In Supabase, **Authentication → Sign In / Providers**, make sure "Allow new users to sign up" is **off**.
   Any signed-in account can read the registrations, which include phone numbers.
4. Sign in on `host.html` with the same admin email and password as the birthday notes inbox.
   That login also opens the birthday notes, so create a separate Supabase project if someone else will use the host desk.
