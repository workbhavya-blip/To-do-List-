# BloomList — Grow as You Go

BloomList is an ADHD-friendly productivity garden with tasks, a brain dump, focus sessions, a virtual forest, Moss customisation, and personal achievements. Each account keeps its own progress, and every five completed tasks help grow a tree.

## Account and database setup

BloomList uses Supabase Auth, PostgreSQL, row-level security (RLS), and private Supabase Storage for avatars. The browser only uses the public anon/publishable key; the service-role key is used only by the account-deletion Edge Function.

1. Create a Supabase project. In **Authentication → Providers**, enable email/password sign-in and set the server-side password policy to at least 12 characters with letters and digits. In **Authentication → URL Configuration**, set the site URL and add your local and production app URLs to the redirect allow-list (for example, `http://localhost:8000/**` and `https://your-site.example/**`).
2. From the project root, link the Supabase CLI and apply the database migration:

   ```powershell
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

   The migration creates private profiles and per-account app-state rows, RLS policies, a new-user profile/starter-garden trigger, and a private avatar bucket. Tasks and related features retain their existing JSON state format, with one allow-listed row per feature and a `user_id` foreign key.
3. In `supabase-config.js`, replace the placeholder URL and key with the project URL and public anon/publishable key from **Project Settings → API**. Never put a service-role key in this file.
4. Deploy the account-deletion function and configure its exact allowed site origin:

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
- Account deletion requires the deployed Edge Function. It deletes the authenticated Supabase user; database rows cascade, and the function removes the private avatar first.

The Supabase URL/key placeholders are intentional. Until you configure a real project, authentication remains unavailable and the app displays a setup message rather than pretending to sign users in.
