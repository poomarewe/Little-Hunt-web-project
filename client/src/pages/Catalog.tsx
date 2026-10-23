import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import CatalogSearch from '../CatalogSearch';
import { useProductFeed } from '../catalog-feed';
import { money, useResource } from '../api';
import { useInstantCartAdd } from '../cart-add';
import { ProductGallery } from '../ProductGallery';
import CatalogAutoLoad from '../CatalogAutoLoad';
import { LoadState, Notice, ProductImage, GallerySkeleton } from '../components';
import type { Product, Lookup } from '../types';
import { useSession } from '../session';
import { Icon } from '../design';
import { setPageMetadata } from '../metadata';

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
    document.getElementById('catalog')?.scrollIntoView({
      behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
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
          <ProductGallery key={feedParams.toString()} batches={list.batches} />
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
        {list.data && list.data.total > 0 && (
          <CatalogAutoLoad
            enabled={!list.error && (list.batches.at(-1)?.items.length || 0) > 0}
            loading={list.loading}
            generation={list.batches.length}
            onLoad={list.loadMore}
          />
        )}
      </section>
    </>
  );
}
export function ProductDetail() {
  const { id } = useParams(),
    resource = useResource<Product>(`/products/${id}`),
    session = useSession(),
    navigate = useNavigate();
  const add = useInstantCartAdd();
  const [quantity, setQuantity] = useState(1);
  useEffect(() => setQuantity(1), [id]);
  const product = resource.data;
  useEffect(() => {
    if (!product) return;
    const description = product.description
      .split(/\n\s*\nPhoto by /)[0]
      .replace(/\s+/g, ' ')
      .trim();
    setPageMetadata(
      `${product.name} | little haunt`,
      description.slice(0, 160) ||
        `Discover ${product.name} by ${product.brandName} at little haunt.`,
      `/products/${product.id}`,
      true,
      product.imageUrl || undefined,
    );
  }, [product]);
  const rawDescription = product?.description || '';
  const creditStart = rawDescription.search(/\n\s*\n(?=Photo by [^\n]+ on Unsplash\.)/);
  const description = creditStart >= 0 ? rawDescription.slice(0, creditStart) : rawDescription;
  const photoCredit = creditStart >= 0 ? rawDescription.slice(creditStart).trim() : '';
  return (
    <section className="content product-detail-page">
      <LoadState {...resource} retry={resource.refresh}>
        {product && (
          <div className="detail-grid">
            <div className="detail-gallery">
              <div className="detail-image">
                <ProductImage url={product.imageUrl} name={product.name} />
              </div>
            </div>
            <div className="detail-copy">
              <p className="detail-kicker">
                {[product.brandName, product.typeName].filter(Boolean).join(' · ')}
              </p>
              <h1>{product.name}</h1>
              <p className="price">{money(product.price)}</p>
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
                      disabled={quantity <= 1}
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
                      onChange={(e) => setQuantity(Number(e.target.value))}
                    />
                    <button
                      type="button"
                      className="secondary"
                      aria-label="Increase quantity"
                      disabled={quantity >= 999}
                      onClick={() => setQuantity(Math.min(999, quantity + 1))}
                    >
                      +
                    </button>
                  </div>
                  <button
                    className="detail-purchase"
                    disabled={
                      session.loading ||
                      !Number.isInteger(quantity) ||
                      quantity < 1 ||
                      quantity > 999
                    }
                    onClick={() => {
                      if (!session.user) {
                        navigate('/login');
                        return;
                      }
                      add(product, quantity);
                    }}
                  >
                    Add to cart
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
                    {description || 'No description available.'}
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
                {photoCredit && (
                  <details>
                    <summary>
                      Photo credits
                      <Icon name="plus" />
                    </summary>
                    <p className="detail-accordion-body description-text">{photoCredit}</p>
                  </details>
                )}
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
