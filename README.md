# Simple Product Catalogue

A small React and Vite product catalogue with a Supabase backed administrator area.

## Local setup

1. Create a Supabase project.
2. In **Project Settings → API**, the provided project URL and publishable key are configured in `.env`; for another project, use `.env.example` as a template. These are browser-safe values; never put a service role key in the app.
3. Apply the SQL files in `supabase/migrations` in order using the Supabase SQL editor or Supabase CLI. The initial migration creates the catalogue tables, storage buckets and RLS policies; the product details migration adds descriptions and extra image paths.
4. In **Authentication → Providers → Email**, disable public signups. In **Authentication → Users**, create the administrator account.
5. In SQL Editor, grant the admin claim to that user (replace the UUID with the ID shown in Authentication → Users):

   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   where id = 'REPLACE-WITH-ADMIN-USER-UUID'::uuid;
   ```

   Sign out and back in after granting the claim. Database and storage writes require this `app_metadata.role = admin` claim; a normal signed-in user cannot modify catalogue data.
6. Run `npm install`, `npm run dev`. Build with `npm run build`; run checks with `npm run test`.

## Deployment

Deploy the repository to Cloudflare Pages with build command `npm run build` and output directory `dist`. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the Pages environment variables. Cloudflare Pages serves the SPA entry for client-side routes.

Supabase is required for live product and settings data. Without configured credentials, the public page shows a connection error and the admin area explains which variables are missing.


