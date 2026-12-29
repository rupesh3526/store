export type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  image_path: string | null;
  gallery_paths: string[];
  stock_quantity: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ProductInput = {
  name: string;
  description?: string | null;
  price: number;
  image_path?: string | null;
  gallery_paths?: string[];
  stock_quantity?: number;
  is_active?: boolean;
};

export type StoreSettings = {
  id: string;
  store_name: string;
  logo_path: string | null;
  phone_number: string | null;
  whatsapp_number: string | null;
  currency_code: string;
  currency_symbol: string;
  updated_at: string;
};

export type StoreSettingsInput = Partial<
  Pick<StoreSettings, 'store_name' | 'logo_path' | 'phone_number' | 'whatsapp_number' | 'currency_code' | 'currency_symbol'>
>;
