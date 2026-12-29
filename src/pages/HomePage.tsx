import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getStoreSettings, listActiveProducts } from '../services/catalog';
import { PRODUCT_IMAGE_BUCKET, STORE_ASSET_BUCKET, publicImageUrl } from '../lib/supabase';
import type { Product, StoreSettings } from '../types/catalog';
import { whatsappUrl } from '../utils/contact';
import './home-page.css';

function currency(value: number, settings: StoreSettings | null) {
  const symbol = settings?.currency_symbol || '₹';
  return `${symbol}${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function ProductCard({ product, settings }: { product: Product; settings: StoreSettings | null }) {
  const available = Number(product.stock_quantity || 0) > 0;
  const whatsApp = whatsappUrl(settings?.whatsapp_number, product.name, product.id);

  return (
    <article className="catalog-card">
      <div className="catalog-card-image">
        {product.image_path ? (
          <Link to={`/product/${encodeURIComponent(product.id)}`} aria-label={`View ${product.name} details`}>
            <img src={product.image_path.startsWith('http') ? product.image_path : publicImageUrl(product.image_path, PRODUCT_IMAGE_BUCKET) || ''} alt={product.name} loading="lazy" />
          </Link>
        ) : (
          <div className="catalog-image-placeholder" aria-label="No product image">
            <span>Product image</span>
          </div>
        )}
        <span className={`stock-pill ${available ? 'in-stock' : 'out-stock'}`}>
          {available ? 'In stock' : 'Out of stock'}
        </span>
      </div>
      <div className="catalog-card-body">
        <Link className="catalog-card-title" to={`/product/${encodeURIComponent(product.id)}`}>{product.name}</Link>
        <p className="catalog-price">{currency(Number(product.price), settings)}</p>
        <div className="catalog-card-actions">
          <Link className="contact-button details-button" to={`/product/${encodeURIComponent(product.id)}`}>View details</Link>
          {settings?.phone_number ? (
            <a className="contact-button call-button" href={`tel:${settings.phone_number}`}>Call</a>
          ) : null}
          {whatsApp ? (
            <a className="contact-button whatsapp-button" href={whatsApp} target="_blank" rel="noreferrer">WhatsApp</a>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    Promise.all([listActiveProducts(), getStoreSettings()])
      .then(([productRows, store]) => {
        if (!alive) return;
        setProducts(productRows);
        setSettings(store);
      })
      .catch(() => alive && setError('We couldn’t load the catalogue right now. Please try again shortly.'))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return query ? products.filter((product) => product.name.toLocaleLowerCase().includes(query)) : products;
  }, [products, search]);

  return (
    <main className="catalog-page">
      <header className="catalog-header">
        <a className="store-brand" href="/" aria-label={`${settings?.store_name || 'Store'} home`}>
          {settings?.logo_path ? <img src={publicImageUrl(settings.logo_path, STORE_ASSET_BUCKET) || ''} alt="" /> : <span className="brand-mark">{(settings?.store_name || 'S').slice(0, 1).toUpperCase()}</span>}
          <span>{settings?.store_name || 'Our Store'}</span>
        </a>
        <a className="header-contact" href={settings?.phone_number ? `tel:${settings.phone_number}` : '#catalogue'}>
          {settings?.phone_number ? `Call ${settings.phone_number}` : 'Explore catalogue'}
        </a>
      </header>

      <section className="catalog-hero">
        <div className="hero-copy">
          <span className="eyebrow">Thoughtfully selected</span>
          <h1>Find something<br /><em>you’ll love.</em></h1>
          <p>Browse our latest collection and get in touch to check availability.</p>
        </div>
        <div className="hero-decoration" aria-hidden="true"><span>CURATED<br />FOR YOU</span><i /></div>
      </section>

      <section className="catalog-section" id="catalogue">
        <div className="catalog-heading">
          <div><span className="eyebrow">The collection</span><h2>Our products</h2></div>
          <label className="search-box">
            <span aria-hidden="true">⌕</span>
            <input type="search" placeholder="Search products" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search products" />
          </label>
        </div>
        {loading ? <div className="catalog-state">Loading the collection…</div> : null}
        {!loading && error ? <div className="catalog-state error-state">{error}</div> : null}
        {!loading && !error && filtered.length === 0 ? <div className="catalog-state">{search ? 'No products match your search.' : 'Our collection is being updated. Please check back soon.'}</div> : null}
        {!loading && !error && filtered.length > 0 ? (
          <div className="catalog-grid">{filtered.map((product) => <ProductCard key={product.id} product={product} settings={settings} />)}</div>
        ) : null}
      </section>

      <footer className="catalog-footer">
        <div className="footer-brand">{settings?.store_name || 'Our Store'}</div>
        <p>Questions about an item? We’re happy to help.</p>
        <div className="footer-links">
          {settings?.phone_number ? <a href={`tel:${settings.phone_number}`}>Call us</a> : null}
          {whatsappUrl(settings?.whatsapp_number) ? <a href={whatsappUrl(settings?.whatsapp_number) || undefined} target="_blank" rel="noreferrer">WhatsApp</a> : null}
        </div>
        <small>© {new Date().getFullYear()} {settings?.store_name || 'Our Store'}</small>
      </footer>
    </main>
  );
}

