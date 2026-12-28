# BloomList — Grow as You Go

BloomList is an ADHD-friendly productivity garden with tasks, a brain dump, focus sessions, a virtual forest, Moss customisation, personal achievements, a daily login calendar, a personal growth journal, yearly goals, an independent Monthly Growth Report, and a private Motivation Vault for personal video recordings. Each account keeps its own progress, and every five completed tasks help grow a tree.

The Today page offers an interactive Moss-led guided tour of the main pages, with a final stop for account preferences. New users can start the tour from onboarding after their completion is saved.

The interface uses a cozy pixel-game theme with Press Start 2P, Silkscreen, and Nunito typography. Its reusable pixel icon sprite is `pixel-art-icons.svg`; login dates, activity history, journal entries, goals, milestones, and reminders are separate from existing task records.

## Account and database setup

BloomList uses Supabase Auth, PostgreSQL, row-level security (RLS), and private Supabase Storage for avatars. The browser only uses the public anon/publishable key; the service-role key is used only by the account-deletion Edge Function.

1. Create a Supabase project. In **Authentication → Providers**, enable email/password sign-in and set the server-side password policy to at least 12 characters with letters and digits. In **Authentication → URL Configuration**, set the site URL and add your local and production app URLs to the redirect allow-list (for example, `http://localhost:8000/**` and `https://your-site.example/**`).
2. From the project root, link the Supabase CLI and apply the database migration:

   ```powershell
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

   The migrations create private profiles and per-account app-state rows, RLS policies, a new-user profile/starter-garden trigger, private avatar and Motivation Vault buckets, a per-user daily login/reward ledger, journal and immutable activity records, yearly goals and progress history, milestones, reminders, and private video metadata. Tasks retain their existing JSON state format; completion events are separately snapshotted so later task edits or deletion do not erase newly recorded activity.
3. Configure `supabase-config.js` with the project URL and public anon/publishable key from **Project Settings → API**. Never put a service-role key in this file.
4. Deploy the account-deletion function after applying the migrations; it removes private avatars and Motivation Vault objects before deleting an account. Configure its exact allowed site origin:

   ```powershell
   npx supabase functions deploy delete-account --project-ref YOUR_PROJECT_REF
   npx supabase secrets set BLOOMLIST_SITE_ORIGIN=https://your-site.example
   ```

   For local development, set `BLOOMLIST_SITE_ORIGIN=http://localhost:8000` instead. Supabase supplies the function’s project URL, anon key, and service-role key as server-side environment variables. Do not copy those secrets into browser code.
5. Serve the static site over localhost or HTTPS. For example:

   ```powershell
   python -m http.server 8000
   ```

   Then open `http://localhost:8000`. Opening `index.html` directly as a `file:` URL is not supported for secure authentication.

## Account behavior

- Supabase handles password hashing, persistent sessions, verification emails, and password recovery.
- The database policies derive access from `auth.uid()`. The state-save function also checks the signed-in user against the supplied account ID; changing a browser URL or request cannot grant access to another account.
- Existing browser-only BloomList data is not copied automatically. On first sign-in, users can explicitly import it into that account or start fresh. The original browser data is left untouched.
- Feature state is cached locally under account-specific keys and synced to that account. If a save cannot reach Supabase, BloomList keeps the local pending change and offers a retry.
- The Daily Login Calendar stores one visit per local calendar day after an explicit successful sign-in (not on refresh or restored sessions). Its RLS-protected history and one-time milestone rewards remain in Supabase across sessions.
- Daily task, subtask, focus, XP, fruit, and achievement activity is saved as per-user event history. Existing task/focus/forest state is used to seed records still present when the feature first loads; events from tasks deleted before this migration cannot be reconstructed if no historical snapshot exists.
- Journal reflections and goals are stored in dedicated RLS-protected rows. Goal progress changes create a separate history record, and milestones/reminders remain attached to their owner's goal.
- Monthly Growth Report is a separate sidebar page. It reads the signed-in user's activity, login, journal, goal, milestone, and progress-history rows to create historical month comparisons and goal charts; it does not use sample data or merge with Calendar & Journal or Yearly Goals.
- Motivation Vault is a separate, authenticated sidebar page. Its videos are stored in a private Supabase Storage bucket, with user-owned metadata protected by RLS and short-lived signed playback links. MP4, MOV, WebM, OGV, and OGG uploads are limited to 250 MB per recording; browser recording is offered only when camera and microphone recording are supported.
- Goal reminders are in-app only and are checked while BloomList is open. The app does not claim to notify when closed; no push service or background scheduler is configured.
- Account deletion requires the deployed Edge Function. It deletes the authenticated Supabase user; database rows cascade, and the function removes the private avatar first.

If `supabase-config.js` contains placeholders, authentication remains unavailable and the app displays a setup message rather than pretending to sign users in. Use only a public anon/publishable key in browser code.
