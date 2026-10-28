import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Product } from './types';
import { money, prefetchResource } from './api';
import { useInstantCartAdd } from './cart-add';
import { useSession } from './session';
import { Icon } from './design';
import catalogImageSizes from './catalog-image-sizes.json';
export { Notice } from './notifications';
import { Notice } from './notifications';
export function LoadState({
  loading,
  error,
  retry,
  children,
  skeleton,
}: {
  skeleton?: ReactNode;
  loading: boolean;
  error: string;
  retry: () => void;
  children: ReactNode;
}) {
  if (loading)
    return (
      <div className="resource-skeleton" role="status" aria-label="Loading…">
        <span className="sr-only">Loading…</span>
        {skeleton || (
          <>
            <span className="skeleton-line" />
            <span className="skeleton-line short" />
            <span className="skeleton-block" />
            <span className="skeleton-line" />
          </>
        )}
      </div>
    );
  if (error)
    return (
      <>
        <Notice error={error} />
        <button className="secondary" onClick={retry}>
          Try again
        </button>
        {children}
      </>
    );
  return <>{children}</>;
}
export function ProductImage({
  url,
  name,
  className,
  dimensions,
  loadEnabled = true,
  eager = false,
  onLoadComplete,
}: {
  url: string | null;
  name: string;
  className?: string;
  dimensions?: number[];
  loadEnabled?: boolean;
  eager?: boolean;
  onLoadComplete?: () => void;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const loaded = url !== null && loadedUrl === url;
  if (url && !loadEnabled)
    return <div className="image-placeholder image-pending" aria-hidden="true" />;
  return url && failedUrl !== url ? (
    <img
      className={`${className || ''}${loaded ? ' is-loaded' : ''}`.trim()}
      src={url}
      alt={name}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : 'auto'}
      decoding="async"
      width={dimensions?.[0]}
      height={dimensions?.[1]}
      onLoad={() => {
        setLoadedUrl(url);
        onLoadComplete?.();
      }}
      onError={() => {
        setFailedUrl(url);
        onLoadComplete?.();
      }}
    />
  ) : (
    <div className="image-placeholder" aria-label="No image available">
      ✦
    </div>
  );
}
export function ProductCard({
  product,
  imageLoadEnabled = true,
  eagerImage = false,
  onImageSettled,
}: {
  product: Product;
  imageLoadEnabled?: boolean;
  eagerImage?: boolean;
  onImageSettled?: () => void;
}) {
  const session = useSession();
  const add = useInstantCartAdd();
  const navigate = useNavigate();
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (quickViewOpen && !dialog.open) dialog.showModal();
    else if (!quickViewOpen && dialog.open) dialog.close();
  }, [quickViewOpen]);
  function quickAdd() {
    if (session.loading) return;
    if (!session.user) {
      navigate('/login');
      return;
    }
    add(product, 1);
  }
  return (
    <article className="product-card">
      <Link
        className="product-card-link"
        onMouseEnter={() => void prefetchResource(`/products/${product.id}`)}
        onFocus={() => void prefetchResource(`/products/${product.id}`)}
        to={`/products/${product.id}`}
        aria-label={`${product.name} ${money(product.price)}`}
      >
        <div className="product-image">
          <ProductImage
            url={product.imageUrl}
            name={product.name}
            className="product-photo"
            dimensions={
              (catalogImageSizes as Record<string, number[]>)[product.imageUrl || ''] || [800, 1000]
            }
            loadEnabled={imageLoadEnabled}
            eager={eagerImage}
            onLoadComplete={onImageSettled}
          />
        </div>
        <div className="product-copy">
          <h3>{product.name}</h3>
          <strong>{money(product.price)}</strong>
        </div>
      </Link>
      {session.user?.role !== 'admin' && (
        <button
          type="button"
          className="product-quick-add"
          onClick={quickAdd}
          disabled={session.loading}
          aria-label={`Add to cart ${product.name}`}
        >
          <Icon name="bag" />
        </button>
      )}
      <button
        type="button"
        className="quick-view-trigger"
        onClick={() => setQuickViewOpen(true)}
        aria-label={`Quick view ${product.name}`}
      >
        Quick view
      </button>
      <dialog
        ref={dialogRef}
        className="quick-view-dialog"
        aria-labelledby={`quick-view-title-${product.id}`}
        onClose={() => setQuickViewOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) setQuickViewOpen(false);
        }}
      >
        <button
          type="button"
          className="quick-view-close"
          aria-label="Close quick view"
          onClick={() => setQuickViewOpen(false)}
        >
          <span aria-hidden="true">×</span>
        </button>
        <div className="quick-view-layout">
          <div className="quick-view-photo">
            <ProductImage
              url={product.imageUrl}
              name={product.name}
              loadEnabled={quickViewOpen}
            />
          </div>
          <div className="quick-view-content">
            <p className="quick-view-kicker">
              {[product.brandName, product.typeName].filter(Boolean).join(' · ')}
            </p>
            <h2 id={`quick-view-title-${product.id}`}>{product.name}</h2>
            <p className="quick-view-price">{money(product.price)}</p>
            <p className="quick-view-description">
              {product.description
                .split(/\n\s*\nPhoto by /)[0]
                .replace(/\s+/g, ' ')
                .trim() || 'A little favorite from the little haunt collection.'}
            </p>
            <div className="quick-view-actions">
              <Link
                className="button secondary"
                to={`/products/${product.id}`}
                onClick={() => setQuickViewOpen(false)}
              >
                View details
              </Link>
              {session.user?.role !== 'admin' && (
                <button
                  type="button"
                  onClick={() => {
                    quickAdd();
                    setQuickViewOpen(false);
                  }}
                  disabled={session.loading}
                >
                  Add to cart
                </button>
              )}
            </div>
          </div>
        </div>
      </dialog>
    </article>
  );
}

export function GallerySkeleton() {
  return (
    <div className="product-grid" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <span key={index} className="skeleton-tile skeleton-block" />
      ))}
    </div>
  );
}
