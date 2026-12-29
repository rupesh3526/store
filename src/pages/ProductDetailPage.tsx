import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getStoreSettings, listActiveProducts } from '../services/catalog';
import { PRODUCT_IMAGE_BUCKET, STORE_ASSET_BUCKET, publicImageUrl } from '../lib/supabase';
import type { Product, StoreSettings } from '../types/catalog';
import { whatsappUrl } from '../utils/contact';
import './product-detail-page.css';

function currency(value: number, settings: StoreSettings | null) {
  const symbol = settings?.currency_symbol || '₹';
  return `${symbol}${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function imageUrl(path: string) {
  return path.startsWith('http') ? path : publicImageUrl(path, PRODUCT_IMAGE_BUCKET) || '';
}

export default function ProductDetailPage() {
  const { productId } = useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [selectedImage, setSelectedImage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    Promise.all([listActiveProducts(), getStoreSettings()])
      .then(([products, store]) => {
        if (!alive) return;
        const match = products.find((item) => item.id === productId) || null;
        setProduct(match);
        setSettings(store);
        setSelectedImage(match?.image_path || match?.gallery_paths?.[0] || '');
      })
      .catch(() => alive && setError('We couldn’t load this product right now. Please try again shortly.'))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [productId]);

  const images = useMemo(() => {
    if (!product) return [];
    return [...new Set([product.image_path, ...(product.gallery_paths || [])].filter((path): path is string => Boolean(path)))];
  }, [product]);

  if (loading) return <main className="detail-state">Loading product…</main>;
  if (error) return <main className="detail-state detail-error">{error}<p><Link to="/">Back to catalogue</Link></p></main>;
  if (!product) return <main className="detail-state">Product not found or no longer available.<p><Link to="/">Back to catalogue</Link></p></main>;

  const available = Number(product.stock_quantity || 0) > 0;
  const whatsApp = whatsappUrl(settings?.whatsapp_number, product.name, product.id);

  return (
    <main className="product-detail-page">
      <header className="catalog-header">
        <Link className="store-brand" to="/" aria-label={`${settings?.store_name || 'Store'} home`}>
          {settings?.logo_path ? <img src={publicImageUrl(settings.logo_path, STORE_ASSET_BUCKET) || ''} alt="" /> : <span className="brand-mark">{(settings?.store_name || 'S').slice(0, 1).toUpperCase()}</span>}
          <span>{settings?.store_name || 'Our Store'}</span>
        </Link>
        <Link className="header-contact" to="/#catalogue">Back to catalogue</Link>
      </header>

      <section className="product-detail-wrap">
        <Link className="detail-back" to="/#catalogue">← All products</Link>
        <div className="product-detail-layout">
          <div className="product-gallery">
            <div className="product-gallery-main">
              {selectedImage ? <img src={imageUrl(selectedImage)} alt={product.name} /> : <div className="catalog-image-placeholder"><span>Product image</span></div>}
            </div>
            {images.length > 1 ? <div className="product-gallery-thumbnails" aria-label="More product images">
              {images.map((path, index) => <button key={`${path}-${index}`} type="button" className={`gallery-thumbnail ${selectedImage === path ? 'selected' : ''}`} onClick={() => setSelectedImage(path)} aria-label={`Show product image ${index + 1}`} aria-pressed={selectedImage === path}>
                <img src={imageUrl(path)} alt="" loading="lazy" />
              </button>)}
            </div> : null}
          </div>

          <div className="product-detail-copy">
            <span className="eyebrow">Product details</span>
            <h1>{product.name}</h1>
            <p className="detail-price">{currency(Number(product.price), settings)}</p>
            <span className={`detail-stock ${available ? 'in-stock' : 'out-stock'}`}>{available ? 'In stock' : 'Out of stock'}</span>
            <div className="detail-description">
              <h2>Description</h2>
              {product.description?.trim() ? <p>{product.description}</p> : <p>Contact us to learn more about this product.</p>}
            </div>
            <div className="detail-actions">
              {settings?.phone_number ? <a className="contact-button call-button" href={`tel:${settings.phone_number}`}>Call about this product</a> : null}
              {whatsApp ? <a className="contact-button whatsapp-button" href={whatsApp} target="_blank" rel="noreferrer">Ask on WhatsApp</a> : null}
            </div>
          </div>
        </div>
      </section>
      <footer className="catalog-footer"><div className="footer-brand">{settings?.store_name || 'Our Store'}</div><small>© {new Date().getFullYear()} {settings?.store_name || 'Our Store'}</small></footer>
    </main>
  );
}
