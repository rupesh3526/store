import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const anonKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY)?.trim();

/** Null until public Supabase credentials are configured in the deployment environment. */
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }
  return supabase;
}

export const PRODUCT_IMAGE_BUCKET = 'product-images';
export const STORE_ASSET_BUCKET = 'store-assets';
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

function validateImage(file: File): void {
  if (!allowedImageTypes.has(file.type)) throw new Error('Choose a JPG, PNG, or WebP image.');
  if (file.size > MAX_IMAGE_SIZE) throw new Error('Images must be 5 MB or smaller.');
}

export async function uploadImage(bucket: string, file: File): Promise<string> {
  validateImage(file);
  const client = requireSupabase();
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await client.storage.from(bucket).upload(path, file, {
    cacheControl: '3600',
    contentType: file.type,
    upsert: false,
  });
  if (error) throw error;
  return path;
}

export function publicImageUrl(path: string | null | undefined, bucket = PRODUCT_IMAGE_BUCKET): string | null {
  if (!path) return null;
  const client = requireSupabase();
  return client.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export async function deleteImage(bucket: string, path: string | null | undefined): Promise<void> {
  if (!path) return;
  const { error } = await requireSupabase().storage.from(bucket).remove([path]);
  if (error) throw error;
}

