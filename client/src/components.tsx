import { useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Product } from './types';
import { money, prefetchResource, useAction } from './api';
import { useSession } from './session';
import { Icon } from './design';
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
}: {
  url: string | null;
  name: string;
  className?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  return url && failedUrl !== url ? (
    <img
      className={className}
      src={url}
      alt={name}
      loading="lazy"
      onError={() => setFailedUrl(url)}
    />
  ) : (
    <div className="image-placeholder" aria-label="No image available">
      ✦
    </div>
  );
}
export function ProductCard({ product }: { product: Product }) {
  const session = useSession();
  const action = useAction();
  const navigate = useNavigate();
  const pending = useRef(false);
  function quickAdd() {
    if (pending.current || session.loading) return;
    if (!session.user) {
      navigate('/login');
      return;
    }
    pending.current = true;
    void action
      .run(async () => {
        await session.addToCart(product.id, 1);
      }, 'Added to cart.')
      .finally(() => {
        pending.current = false;
      });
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
          <ProductImage url={product.imageUrl} name={product.name} className="product-photo" />
        </div>
        <div className="product-copy">
          <span className="muted small">
            {product.brandName} · {product.typeName}
          </span>
          <h3>{product.name}</h3>
          <strong>{money(product.price)}</strong>
        </div>
      </Link>
      {session.user?.role !== 'admin' && (
        <button
          type="button"
          className="product-quick-add"
          onClick={quickAdd}
          disabled={action.busy || session.loading}
          aria-label={`Add to cart ${product.name}`}
          aria-busy={action.busy}
        >
          <Icon name="bag" />
          <span>{action.busy ? 'Adding…' : 'Add to cart'}</span>
        </button>
      )}
      <Notice {...action} />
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
