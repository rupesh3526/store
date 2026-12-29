alter table public.products
  add column if not exists description text,
  add column if not exists gallery_paths text[] not null default '{}';

comment on column public.products.description is 'Long form product description shown on the product detail page.';
comment on column public.products.gallery_paths is 'Additional product image paths in the product-images storage bucket.';
