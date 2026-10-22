import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import CatalogSearch from '../CatalogSearch';
import { useProductFeed } from '../catalog-feed';
import { api, json, money, useAction, useResource } from '../api';
import { LoadState, Notice, ProductCard, ProductImage, GallerySkeleton } from '../components';
import type { Product, Lookup } from '../types';
import { useSession } from '../session';
import { Icon } from '../design';

export function Catalog() {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get('q') || '');
  const activeQuery = params.get('q') || '';
  useEffect(() => setQuery(activeQuery), [activeQuery]);
  const feedParams = new URLSearchParams(params);
  feedParams.delete('page');
  const list = useProductFeed(feedParams.toString()),
    brands = useResource<Lookup[]>('/brands'),
    types = useResource<Lookup[]>('/product-types');
  function filter(key: string, value: string) {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    next.delete('page');
    setParams(next);
  }
  function search() {
    filter('q', query);
    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
  }
  return (
    <>
      <CatalogSearch query={query} onQuery={setQuery} onSearch={search} />
      <section className="content catalog" id="catalog">
        <div className="catalog-heading">
          <h1>Shop all</h1>
          {list.data && <p aria-live="polite">{list.data.total.toLocaleString('en-US')} items</p>}
        </div>
        <div className="filters">
          <select
            aria-label="Brand"
            value={params.get('brandId') || ''}
            onChange={(e) => filter('brandId', e.target.value)}
          >
            <option value="">All brands</option>
            {brands.data?.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Product category"
            value={params.get('typeId') || ''}
            onChange={(e) => filter('typeId', e.target.value)}
          >
            <option value="">All categories</option>
            {types.data?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          {params.get('q') && (
            <button
              className="secondary"
              onClick={() => {
                setQuery('');
                filter('q', '');
              }}
            >
              Clear “{params.get('q')}” ×
            </button>
          )}
        </div>
        <Notice error={brands.error || types.error} />
        <LoadState
          skeleton={<GallerySkeleton />}
          loading={list.loading && !list.data}
          error={list.data ? '' : list.error}
          retry={list.refresh}
        >
          <div className="product-grid">
            {list.data?.items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
          {list.data?.items.length === 0 && (
            <p className="empty">No products found. Try another search or filter.</p>
          )}
        </LoadState>
        <Notice error={list.data ? list.error : ''} />
        {list.data && list.error && (
          <button className="secondary" onClick={list.refresh}>
            Try again
          </button>
        )}
        {list.data && (
          <div className="pagination load-more">
            <p className="muted small" aria-live="polite">
              Showing {list.data.items.length} of {list.data.total} items
            </p>
            {list.data.items.length < list.data.total && !list.error && (
              <button
                className="secondary"
                disabled={list.loading}
                onClick={list.error ? list.refresh : list.loadMore}
              >
                {list.loading ? 'Loading…' : list.error ? 'Retry loading more' : 'Load more'}
              </button>
            )}
          </div>
        )}
      </section>
    </>
  );
}
export function ProductDetail() {
  const { id } = useParams(),
    resource = useResource<Product>(`/products/${id}`),
    session = useSession(),
    action = useAction(),
    navigate = useNavigate();
  const [quantity, setQuantity] = useState(1);
  useEffect(() => setQuantity(1), [id]);
  const product = resource.data;
  return (
    <section className="content product-detail-page">
      <LoadState {...resource} retry={resource.refresh}>
        {product && (
          <div className="detail-grid">
            <div className="detail-gallery">
              <div className="detail-image">
                <ProductImage url={product.imageUrl} name={product.name} />
              </div>
              <div className="detail-image-caption">
                <span>{product.brandName}</span>
                <span>01 / 01</span>
              </div>
            </div>
            <div className="detail-copy">
              <p className="detail-kicker">{product.typeName}</p>
              <h1>{product.name}</h1>
              <p className="price">{money(product.price)}</p>
              <p className="detail-currency">Price in Thai baht · THB</p>
              <Notice {...action} />
              {session.user?.role === 'admin' ? (
                <Link className="button detail-purchase" to={`/admin/products/${id}`}>
                  Edit product
                </Link>
              ) : (
                <div className="buy-actions">
                  <label htmlFor="product-quantity">Quantity</label>
                  <div className="detail-quantity">
                    <button
                      type="button"
                      className="secondary"
                      aria-label="Decrease quantity"
                      disabled={action.busy || quantity <= 1}
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    >
                      −
                    </button>
                    <input
                      id="product-quantity"
                      type="number"
                      min="1"
                      max="999"
                      value={quantity}
                      disabled={action.busy}
                      onChange={(e) => setQuantity(Number(e.target.value))}
                    />
                    <button
                      type="button"
                      className="secondary"
                      aria-label="Increase quantity"
                      disabled={action.busy || quantity >= 999}
                      onClick={() => setQuantity(Math.min(999, quantity + 1))}
                    >
                      +
                    </button>
                  </div>
                  <button
                    className="detail-purchase"
                    disabled={
                      session.loading ||
                      action.busy ||
                      !Number.isInteger(quantity) ||
                      quantity < 1 ||
                      quantity > 999
                    }
                    onClick={() => {
                      if (!session.user) {
                        navigate('/login');
                        return;
                      }
                      void action.run(async () => {
                        await session.addToCart(id!, quantity);
                      }, 'Added to cart.');
                    }}
                  >
                    <Icon name="bag" />
                    {action.busy ? 'Adding…' : 'Add to cart'}
                  </button>
                </div>
              )}
              <div className="detail-service">
                <Icon name="bag" />
                <p>Review your items and total in your cart before placing an order.</p>
              </div>
              <div className="detail-accordions">
                <details open>
                  <summary>
                    Product description
                    <Icon name="plus" />
                  </summary>
                  <div className="detail-accordion-body description-text">
                    {product.description || 'No description available.'}
                  </div>
                </details>
                <details>
                  <summary>
                    Product details
                    <Icon name="plus" />
                  </summary>
                  <dl className="detail-accordion-body detail-specs">
                    <div>
                      <dt>Brand</dt>
                      <dd>{product.brandName}</dd>
                    </div>
                    <div>
                      <dt>Category</dt>
                      <dd>{product.typeName}</dd>
                    </div>
                    <div>
                      <dt>SKU</dt>
                      <dd>{product.sku}</dd>
                    </div>
                  </dl>
                </details>
                <details>
                  <summary>
                    Ordering
                    <Icon name="plus" />
                  </summary>
                  <p className="detail-accordion-body">
                    Choose a quantity and add this item to your cart. Sign in to review your cart
                    and confirm your order. You can track your order from the Orders page.
                  </p>
                </details>
              </div>
              <Link className="detail-continue" to="/home">
                Explore more products <Icon name="arrow" />
              </Link>
            </div>
          </div>
        )}
      </LoadState>
    </section>
  );
}
