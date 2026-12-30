# Art Adda

The event website for Art Adda: students register to teach a skill, learn one, or both, and get a badge with a rangoli they drew.
Friday 1 January 2027, 1:00 PM onwards. No build step.

- `index.html`: the website
- `admin.html`: for organisers (linked at the bottom of the website, needs a login). Who is teaching, who is learning,
  which skills still need a teacher, search, WhatsApp links, a CSV download and a link to the database table
- `event.js`: **edit this** to change the date, time, venue, contact, skills and schedule

## Where registrations go

Each registration becomes a row in the `adda_registrations` table of the Supabase project named in `event.js`.
Read them on `admin.html`, or in Supabase under **Table Editor → adda_registrations**.

## One-time setup in Supabase

1. **SQL Editor → New query**: paste everything from `supabase/setup.sql` and click **Run**.
   Until this is done the form cannot save registrations.
2. **Authentication → Users → Add user → Create new user**: choose an email and password for the organisers
   (tick *Auto Confirm User*). This is the login for `admin.html`.
3. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up".
   Any signed-in account can read the registrations, which include phone numbers.

## Put it online

On Vercel: **Add New → Project**, import this repository, leave the framework as *Other* with no build command, and deploy.
No environment variables are needed.
