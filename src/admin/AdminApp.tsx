import { useEffect, useState, type FormEvent, type ChangeEvent, type ReactNode } from 'react';
import {
  deleteProduct,
  getStoreSettings,
  listProducts,
  removeProductImage,
  removeStoreLogo,
  saveStoreSettings,
  saveProduct,
  uploadProductImage,
  uploadStoreLogo,
} from '../services/catalog';
import { publicImageUrl, requireSupabase, STORE_ASSET_BUCKET, supabase } from '../lib/supabase';
import type { Product, StoreSettings } from '../types/catalog';

const blankSettings: StoreSettings = {
  id: '00000000-0000-0000-0000-000000000001', store_name: '', logo_path: null, phone_number: '', whatsapp_number: '',
  currency_code: 'INR', currency_symbol: '₹', updated_at: '',
};

function AdminShell({ children, page, onLogout }: { children: ReactNode; page: string; onLogout: () => void }) {
  return <div className="min-h-screen bg-slate-50 text-slate-900">
    <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-slate-200 bg-white p-6 md:flex">
      <a href="/admin" className="mb-9 text-lg font-bold tracking-tight">Catalogue Admin</a>
      <nav className="space-y-1 text-sm">
        {[["/admin", "Overview"], ["/admin/products", "Products"], ["/admin/settings", "Store settings"]].map(([href, label]) =>
          <a key={href} href={href} aria-current={page === href ? 'page' : undefined} style={page === href ? { color: '#ffffff', backgroundColor: '#0f172a' } : undefined} className={`block rounded-lg px-3 py-2.5 font-medium ${page === href ? 'text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{label}</a>)}
      </nav>
      <button onClick={onLogout} className="mt-auto rounded-lg border border-slate-200 px-3 py-2 text-left text-sm text-slate-600 hover:bg-slate-50">Sign out</button>
    </aside>
    <header className="flex items-center justify-between border-b bg-white px-5 py-3 md:hidden"><a href="/admin" className="font-bold">Catalogue Admin</a><button onClick={onLogout} className="text-sm">Sign out</button></header>
    <div className="flex gap-2 border-b bg-white px-5 py-2 text-sm md:hidden">{[["/admin", "Overview"], ["/admin/products", "Products"], ["/admin/settings", "Settings"]].map(([href, label]) => <a key={href} href={href} aria-current={page === href ? 'page' : undefined} className={`rounded-lg px-3 py-2 font-medium transition-colors ${page === href ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}>{label}</a>)}</div>
    <main className="mx-auto max-w-6xl p-5 md:ml-60 md:p-10">{children}</main>
  </div>;
}

function Login({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    const { error: authError } = await requireSupabase().auth.signInWithPassword({ email, password });
    if (authError) setError(authError.message); else onLogin();
    setBusy(false);
  }
  return <main className="flex min-h-screen items-center justify-center bg-slate-50 p-5"><form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
    <p className="text-sm font-semibold text-slate-500">STORE MANAGEMENT</p><h1 className="mt-2 text-2xl font-bold">Admin sign in</h1>
    <label className="mt-6 block text-sm font-medium">Email<input required type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2.5" /></label>
    <label className="mt-4 block text-sm font-medium">Password<input required type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2.5" /></label>
    {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
    <button disabled={busy} className="mt-6 w-full rounded-lg bg-slate-900 px-4 py-2.5 font-medium text-white disabled:opacity-60">{busy ? 'Signing in…' : 'Sign in'}</button>
  </form></main>;
}

function Overview({ products, settings }: { products: Product[]; settings: StoreSettings }) {
  const available = products.filter(p => p.is_active && Number(p.stock_quantity) > 0).length;
  const out = products.filter(p => Number(p.stock_quantity) <= 0).length;
  return <><div className="mb-8"><p className="text-sm text-slate-500">Dashboard</p><h1 className="mt-1 text-3xl font-bold">Overview</h1></div>
    <div className="grid gap-4 sm:grid-cols-3">{[['Total products', products.length], ['Available products', available], ['Out of stock', out]].map(([label, value]) => <div key={String(label)} className="rounded-xl border bg-white p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-3 text-3xl font-bold">{value}</p></div>)}</div>
    <div className="mt-6 rounded-xl border bg-white p-5"><p className="text-sm text-slate-500">Current store</p><p className="mt-1 text-lg font-semibold">{settings.store_name || 'Store name not set'}</p><a href="/admin/settings" className="mt-3 inline-block text-sm font-medium underline">Edit store settings</a></div>
  </>;
}

type Draft = { id?: string; name: string; description: string; price: string; stock_quantity: string; is_active: boolean; image_path: string | null; gallery_paths: string[] };
const emptyDraft = (): Draft => ({ name: '', description: '', price: '', stock_quantity: '0', is_active: true, image_path: null, gallery_paths: [] });
function Products({ products, reload }: { products: Product[]; reload: () => Promise<void> }) {
  const [draft, setDraft] = useState<Draft | null>(null); const [file, setFile] = useState<File | null>(null); const [preview, setPreview] = useState(''); const [galleryFiles, setGalleryFiles] = useState<File[]>([]); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [search, setSearch] = useState('');
  const visibleProducts = products.filter(p => `${p.name} ${p.id}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const imageUrl = (path?: string | null) => path?.startsWith('http') ? path : publicImageUrl(path) || '';
  function chooseFile(e: ChangeEvent<HTMLInputElement>) {
    const next = e.target.files?.[0]; if (!next) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type)) { setError('Choose a JPG, PNG, or WebP image.'); return; }
    if (next.size > 5 * 1024 * 1024) { setError('Image must be 5 MB or smaller.'); return; }
    setError(''); setFile(next); setPreview(URL.createObjectURL(next));
  }
  function chooseGalleryFiles(e: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files ?? []);
    if (!draft) return;
    if (selected.some(next => !['image/jpeg', 'image/png', 'image/webp'].includes(next.type))) { setError('Choose JPG, PNG, or WebP images.'); e.target.value = ''; return; }
    if (selected.some(next => next.size > 5 * 1024 * 1024)) { setError('Each image must be 5 MB or smaller.'); e.target.value = ''; return; }
    if (draft.gallery_paths.length + galleryFiles.length + selected.length > 8) { setError('A product can have up to 8 additional images.'); e.target.value = ''; return; }
    setError(''); setGalleryFiles(current => [...current, ...selected]); e.target.value = '';
  }
  async function save(e: FormEvent) {
    e.preventDefault(); if (!draft) return; setBusy(true); setError('');
    const originalGalleryPaths = draft.id ? products.find(p => p.id === draft.id)?.gallery_paths ?? [] : [];
    const uploadedPaths: string[] = [];
    let productSaved = false;
    try {
      const image_path = file ? await uploadProductImage(file) : draft.image_path;
      if (file && image_path && image_path !== draft.image_path) uploadedPaths.push(image_path);
      for (const galleryFile of galleryFiles) uploadedPaths.push(await uploadProductImage(galleryFile));
      const gallery_paths = [...draft.gallery_paths, ...uploadedPaths.filter(path => path !== image_path || !file)];
      const payload = { name: draft.name.trim(), description: draft.description.trim() || null, price: Number(draft.price), stock_quantity: Number(draft.stock_quantity), is_active: draft.is_active, image_path, gallery_paths };
      await saveProduct(payload, draft.id);
      productSaved = true;
      const removedPaths = originalGalleryPaths.filter(path => !gallery_paths.includes(path));
      if (file && draft.image_path) removedPaths.push(draft.image_path);
      await Promise.allSettled(removedPaths.map(path => removeProductImage(path)));
      setDraft(null); setFile(null); setPreview(''); await reload();
      setGalleryFiles([]);
    } catch (err) {
      if (!productSaved) await Promise.all(uploadedPaths.map(path => removeProductImage(path).catch(() => undefined)));
      setError(err instanceof Error ? err.message : 'Could not save product.');
    }
    finally { setBusy(false); }
  }
  async function remove(product: Product) { if (!window.confirm(`Delete “${product.name}”?`)) return; try { await deleteProduct(product.id); await Promise.allSettled([product.image_path, ...(product.gallery_paths ?? [])].filter((path): path is string => Boolean(path)).map(path => removeProductImage(path))); await reload(); } catch (err) { setError(err instanceof Error ? err.message : 'Could not delete product.'); } }
  return <><div className="mb-6 flex items-end justify-between gap-4"><div><p className="text-sm text-slate-500">Catalogue</p><h1 className="mt-1 text-3xl font-bold">Products</h1></div><button onClick={() => { setDraft(emptyDraft()); setFile(null); setPreview(''); setGalleryFiles([]); setError(''); }} className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white">Add product</button></div>
    <label className="mb-4 block text-sm font-medium">Search by product name or ID<input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Enter a product name or ID" className="mt-1 w-full max-w-md rounded-lg border bg-white px-3 py-2.5" /></label>
    {error && !draft && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}
    <div className="overflow-hidden rounded-xl border bg-white"><div className="divide-y">{visibleProducts.map(p => <div key={p.id} className="flex flex-wrap items-center gap-4 p-4"><div className="h-14 w-14 overflow-hidden rounded-lg bg-slate-100">{p.image_path && <img src={imageUrl(p.image_path)} alt="" className="h-full w-full object-cover" />}</div><div className="min-w-32 flex-1"><p className="font-semibold">{p.name}</p><p className="break-all text-xs text-slate-400">ID: {p.id}</p><p className="text-sm text-slate-500">{p.stock_quantity > 0 ? `${p.stock_quantity} in stock` : 'Out of stock'} · {p.is_active ? 'Listed' : 'Hidden'}</p></div><p className="font-medium">{p.price}</p><button onClick={() => { setDraft({ id: p.id, name: p.name, description: p.description ?? '', price: String(p.price), stock_quantity: String(p.stock_quantity), is_active: p.is_active, image_path: p.image_path, gallery_paths: p.gallery_paths ?? [] }); setFile(null); setPreview(''); setGalleryFiles([]); setError(''); }} className="rounded-lg border px-3 py-2 text-sm">Edit</button><button onClick={() => void remove(p)} className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700">Delete</button></div>)}{products.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No products yet. Add your first item.</p> : visibleProducts.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No products match that name or ID.</p> : null}</div></div>
    {draft && <div className="fixed inset-0 z-20 flex items-center justify-center overflow-y-auto bg-slate-900/40 p-4"><form onSubmit={save} className="my-6 w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"><div className="flex justify-between"><h2 className="text-xl font-bold">{draft.id ? 'Edit product' : 'Add product'}</h2><button type="button" onClick={() => setDraft(null)} aria-label="Close">✕</button></div>
      <label className="mt-5 block text-sm font-medium">Product name<input required maxLength={180} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
      <label className="mt-4 block text-sm font-medium">Description<textarea rows={4} maxLength={4000} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} placeholder="Describe this product" className="mt-1 w-full rounded-lg border px-3 py-2" /></label>
      <div className="mt-4 grid grid-cols-2 gap-3"><label className="text-sm font-medium">Price<input required min="0" step="0.01" type="number" value={draft.price} onChange={e => setDraft({ ...draft, price: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2" /></label><label className="text-sm font-medium">Stock quantity<input required min="0" step="1" type="number" value={draft.stock_quantity} onChange={e => setDraft({ ...draft, stock_quantity: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2" /></label></div>
      <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.is_active} onChange={e => setDraft({ ...draft, is_active: e.target.checked })} /> Show this product in the catalogue</label>
      <label className="mt-4 block text-sm font-medium">Product image (JPG, PNG, WebP; max 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseFile} className="mt-1 block w-full text-sm" /></label>
      {(preview || draft.image_path) && <img src={preview || imageUrl(draft.image_path)} alt="Image preview" className="mt-3 h-28 w-28 rounded-lg object-cover" />}
      <label className="mt-4 block text-sm font-medium">Additional images (up to 8; JPG, PNG, WebP; max 5 MB each)<input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={chooseGalleryFiles} className="mt-1 block w-full text-sm" /></label>
      {(draft.gallery_paths.length > 0 || galleryFiles.length > 0) && <div className="mt-3 grid grid-cols-4 gap-2">{draft.gallery_paths.map((path, index) => <div key={path} className="relative"><img src={imageUrl(path)} alt={`Additional image ${index + 1}`} className="h-20 w-full rounded-lg object-cover" /><button type="button" aria-label={`Remove additional image ${index + 1}`} onClick={() => setDraft({ ...draft, gallery_paths: draft.gallery_paths.filter((_, itemIndex) => itemIndex !== index) })} className="absolute right-1 top-1 rounded-full bg-white px-2 text-red-700 shadow">×</button></div>)}{galleryFiles.map((galleryFile, index) => <div key={`${galleryFile.name}-${index}`} className="relative"><img src={URL.createObjectURL(galleryFile)} alt={`New additional image ${index + 1}`} className="h-20 w-full rounded-lg object-cover" /><button type="button" aria-label={`Remove new additional image ${index + 1}`} onClick={() => setGalleryFiles(current => current.filter((_, itemIndex) => itemIndex !== index))} className="absolute right-1 top-1 rounded-full bg-white px-2 text-red-700 shadow">×</button></div>)}</div>}
      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}<div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setDraft(null)} className="rounded-lg border px-4 py-2">Cancel</button><button disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-white disabled:opacity-60">{busy ? 'Saving…' : 'Save product'}</button></div>
    </form></div>}
  </>;
}

function Settings({ settings, reload }: { settings: StoreSettings; reload: () => Promise<void> }) {
  const [form, setForm] = useState<StoreSettings>(settings); const [file, setFile] = useState<File | null>(null); const [preview, setPreview] = useState(''); const [error, setError] = useState(''); const [saved, setSaved] = useState(false); const [busy, setBusy] = useState(false);
  useEffect(() => setForm(settings), [settings]);
  const logoUrl = form.logo_path?.startsWith('http') ? form.logo_path : publicImageUrl(form.logo_path, STORE_ASSET_BUCKET) || '';
  async function submit(e: FormEvent) { e.preventDefault(); setBusy(true); setError(''); setSaved(false); try { const previousLogo = form.logo_path; const logo_path = file ? await uploadStoreLogo(file) : form.logo_path; await saveStoreSettings({ ...form, logo_path }); if (file && previousLogo) await removeStoreLogo(previousLogo); await reload(); setSaved(true); setFile(null); setPreview(''); } catch (err) { setError(err instanceof Error ? err.message : 'Could not save settings.'); } finally { setBusy(false); } }
  function choose(e: ChangeEvent<HTMLInputElement>) { const f = e.target.files?.[0]; if (!f) return; if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 5 * 1024 * 1024) { setError('Choose a JPG, PNG, or WebP image up to 5 MB.'); return; } setError(''); setFile(f); setPreview(URL.createObjectURL(f)); }
  return <><div className="mb-6"><p className="text-sm text-slate-500">Configuration</p><h1 className="mt-1 text-3xl font-bold">Store settings</h1></div><form onSubmit={submit} className="max-w-2xl rounded-xl border bg-white p-6">
    <label className="block text-sm font-medium">Store name<input required value={form.store_name || ''} onChange={e => setForm({ ...form, store_name: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2.5" /></label>
    <div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Business phone<input type="tel" value={form.phone_number || ''} onChange={e => setForm({ ...form, phone_number: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2.5" /></label><label className="text-sm font-medium">WhatsApp number<input type="tel" value={form.whatsapp_number || ''} onChange={e => setForm({ ...form, whatsapp_number: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2.5" /><span className="mt-1 block text-xs text-slate-500">Include country code, digits only is recommended.</span></label></div>
    <div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Currency code<input required maxLength={3} value={form.currency_code || ''} onChange={e => setForm({ ...form, currency_code: e.target.value.toUpperCase() })} className="mt-1 w-full rounded-lg border px-3 py-2.5" /></label><label className="text-sm font-medium">Currency symbol<input required maxLength={5} value={form.currency_symbol || ''} onChange={e => setForm({ ...form, currency_symbol: e.target.value })} className="mt-1 w-full rounded-lg border px-3 py-2.5" /></label></div>
    <label className="mt-5 block text-sm font-medium">Store logo (JPG, PNG, WebP; max 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={choose} className="mt-1 block w-full text-sm" /></label>{(preview || logoUrl) && <div className="mt-3 flex items-center gap-3"><img src={preview || logoUrl} alt="Store logo preview" className="h-20 w-20 rounded-lg object-contain" />{form.logo_path && !preview && <button type="button" onClick={async () => { try { await removeStoreLogo(form.logo_path); setForm({ ...form, logo_path: null }); await saveStoreSettings({ ...form, logo_path: null }); await reload(); } catch (err) { setError(err instanceof Error ? err.message : 'Could not remove logo.'); } }} className="text-sm text-red-700 underline">Remove logo</button>}</div>}
    {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}{saved && <p role="status" className="mt-3 text-sm text-emerald-700">Settings saved.</p>}
    <button disabled={busy} className="mt-6 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60">{busy ? 'Saving…' : 'Save settings'}</button>
  </form></>;
}

export default function AdminApp() {
  const [session, setSession] = useState<any>(null); const [ready, setReady] = useState(false); const [products, setProducts] = useState<Product[]>([]); const [settings, setSettings] = useState<StoreSettings>(blankSettings); const [loadError, setLoadError] = useState(''); const path = window.location.pathname;
  useEffect(() => { if (!supabase) return; let live = true; const client = supabase; client.auth.getSession().then(({ data }) => { if (live) { setSession(data.session); setReady(true); } }); const { data: sub } = client.auth.onAuthStateChange((_event, next) => { setSession(next); setReady(true); }); return () => { live = false; sub.subscription.unsubscribe(); }; }, []);
  async function reload() { setLoadError(''); try { const [ps, st] = await Promise.all([listProducts(), getStoreSettings()]); setProducts(ps); setSettings(st || blankSettings); } catch (err) { setLoadError(err instanceof Error ? err.message : 'Could not load catalogue data.'); } }
  useEffect(() => { if (session) void reload(); }, [session]);
  async function logout() { await requireSupabase().auth.signOut(); window.location.assign('/admin/login'); }
  if (!supabase) return <main className="flex min-h-screen items-center justify-center bg-slate-50 p-5"><p className="max-w-md text-center text-sm text-slate-600">Admin is unavailable until VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are configured.</p></main>;
  if (!ready) return <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading admin…</div>;
  if (!session) return path === '/admin/login' ? <Login onLogin={() => { window.location.assign('/admin'); }} /> : <Login onLogin={() => { window.location.assign('/admin'); }} />;
  return <AdminShell page={path} onLogout={() => void logout()}>{loadError && <div role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{loadError}</div>}{path === '/admin/products' ? <Products products={products} reload={reload} /> : path === '/admin/settings' ? <Settings settings={settings} reload={reload} /> : <Overview products={products} settings={settings} />}</AdminShell>;
}
