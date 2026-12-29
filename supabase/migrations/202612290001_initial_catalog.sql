create extension if not exists "pgcrypto";

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric(12,2) not null check (price >= 0),
  image_path text,
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.store_settings (
  id uuid primary key default gen_random_uuid(),
  store_name text not null default 'My Store',
  logo_path text,
  phone_number text,
  whatsapp_number text,
  currency_code text not null default 'INR',
  currency_symbol text not null default '₹',
  updated_at timestamptz not null default now(),
  constraint store_settings_single_row check (id = '00000000-0000-0000-0000-000000000001'::uuid)
);

insert into public.store_settings (id) values ('00000000-0000-0000-0000-000000000001'::uuid)
on conflict (id) do nothing;

alter table public.products enable row level security;
alter table public.store_settings enable row level security;

drop policy if exists "Anyone can read active products" on public.products;
create policy "Anyone can read active products" on public.products
  for select to anon, authenticated using (is_active = true);

drop policy if exists "Authenticated users manage products" on public.products;
create policy "Authenticated users manage products" on public.products
  for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Anyone can read store settings" on public.store_settings;
create policy "Anyone can read store settings" on public.store_settings
  for select to anon, authenticated using (true);

drop policy if exists "Authenticated users manage store settings" on public.store_settings;
create policy "Authenticated users manage store settings" on public.store_settings
  for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('store-assets', 'store-assets', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view catalogue images" on storage.objects;
create policy "Public can view catalogue images" on storage.objects
  for select to anon, authenticated using (bucket_id in ('product-images', 'store-assets'));

drop policy if exists "Authenticated users upload catalogue images" on storage.objects;
create policy "Authenticated users upload catalogue images" on storage.objects
  for insert to authenticated with check (
    bucket_id in ('product-images', 'store-assets')
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

drop policy if exists "Authenticated users update catalogue images" on storage.objects;
create policy "Authenticated users update catalogue images" on storage.objects
  for update to authenticated
  using (bucket_id in ('product-images', 'store-assets') and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check (bucket_id in ('product-images', 'store-assets') and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Authenticated users delete catalogue images" on storage.objects;
create policy "Authenticated users delete catalogue images" on storage.objects
  for delete to authenticated using (
    bucket_id in ('product-images', 'store-assets')
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

-- Provision the administrator without putting credentials in source control:
-- 1. Create the user in Supabase Dashboard > Authentication > Users.
-- 2. In SQL Editor, replace the UUID below with that user's Auth user ID and run:
-- update auth.users
-- set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
-- where id = 'REPLACE-WITH-ADMIN-USER-UUID'::uuid;
-- Have the admin sign out and back in so their access token receives the updated claim.
