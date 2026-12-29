import { PRODUCT_IMAGE_BUCKET, STORE_ASSET_BUCKET, deleteImage, publicImageUrl, requireSupabase, uploadImage } from '../lib/supabase';
import type { Product, ProductInput, StoreSettings, StoreSettingsInput } from '../types/catalog';

export async function listActiveProducts(): Promise<Product[]> {
  const { data, error } = await requireSupabase()
    .from('products')
    .select('*')
    .eq('is_active', true)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Product[];
}

export async function listProducts(): Promise<Product[]> {
  const { data, error } = await requireSupabase().from('products').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Product[];
}

export async function getStoreSettings(): Promise<StoreSettings> {
  const { data, error } = await requireSupabase().from('store_settings').select('*').limit(1).single();
  if (error) throw error;
  return data as StoreSettings;
}

export async function saveProduct(input: ProductInput, id?: string): Promise<Product> {
  const client = requireSupabase();
  const payload = { ...input, updated_at: new Date().toISOString() };
  const query = id
    ? client.from('products').update(payload).eq('id', id).select().single()
    : client.from('products').insert(payload).select().single();
  const { data, error } = await query;
  if (error) throw error;
  return data as Product;
}

export async function deleteProduct(id: string): Promise<void> {
  const { error } = await requireSupabase().from('products').delete().eq('id', id);
  if (error) throw error;
}

export async function saveStoreSettings(input: StoreSettingsInput): Promise<StoreSettings> {
  const { data, error } = await requireSupabase()
    .from('store_settings')
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq('id', '00000000-0000-0000-0000-000000000001')
    .select()
    .single();
  if (error) throw error;
  return data as StoreSettings;
}

export function uploadProductImage(file: File): Promise<string> {
  return uploadImage(PRODUCT_IMAGE_BUCKET, file);
}

export function uploadStoreLogo(file: File): Promise<string> {
  return uploadImage(STORE_ASSET_BUCKET, file);
}

export function removeProductImage(path: string | null | undefined): Promise<void> {
  return deleteImage(PRODUCT_IMAGE_BUCKET, path);
}

export function removeStoreLogo(path: string | null | undefined): Promise<void> {
  return deleteImage(STORE_ASSET_BUCKET, path);
}

export function productImageUrl(path: string | null | undefined): string | null {
  return publicImageUrl(path, PRODUCT_IMAGE_BUCKET);
}

export function storeLogoUrl(path: string | null | undefined): string | null {
  return publicImageUrl(path, STORE_ASSET_BUCKET);
}
