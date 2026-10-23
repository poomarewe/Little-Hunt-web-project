import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import CatalogSearch from '../CatalogSearch';
import { useProductFeed } from '../catalog-feed';
import { useResource } from '../api';
import { ProductGallery } from '../ProductGallery';
import CatalogAutoLoad from '../CatalogAutoLoad';
import { LoadState, Notice, GallerySkeleton } from '../components';
import type { Lookup } from '../types';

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
