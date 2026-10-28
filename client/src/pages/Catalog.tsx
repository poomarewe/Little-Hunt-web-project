import { useEffect, useRef, useState } from 'react';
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
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const filterSheetRef = useRef<HTMLDialogElement>(null);
  const filterTriggerRef = useRef<HTMLButtonElement>(null);
  const sortMenuRef = useRef<HTMLDivElement>(null);
  const sortTriggerRef = useRef<HTMLButtonElement>(null);
  const activeQuery = params.get('q') || '';
  useEffect(() => setQuery(activeQuery), [activeQuery]);
  const feedParams = new URLSearchParams(params);
  feedParams.delete('page');
  const hasActiveFilters = Boolean(
    params.get('brandId') || params.get('typeId') || params.get('q'),
  );
  const sortOptions: [string, string][] = [
    ['featured', 'Featured'],
    ['newest', 'Newest'],
    ['price-asc', 'Price: low to high'],
    ['price-desc', 'Price: high to low'],
    ['name-asc', 'Name: A to Z'],
  ];
  const activeSort = params.get('sort') || 'featured';
  const activeSortLabel = sortOptions.find(([value]) => value === activeSort)?.[1] || 'Featured';
  const list = useProductFeed(feedParams.toString()),
    brands = useResource<Lookup[]>('/brands'),
    types = useResource<Lookup[]>('/product-types');
  function filter(key: string, value: string) {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    next.delete('page');
    setParams(next);
  }
  function clearAllFacets() {
    const next = new URLSearchParams(params);
    next.delete('brandId');
    next.delete('typeId');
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
  useEffect(() => {
    const dialog = filterSheetRef.current;
    if (!dialog) return;
    if (filterSheetOpen && !dialog.open) {
      filterTriggerRef.current?.focus({ preventScroll: true });
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
    else if (!filterSheetOpen && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }, [filterSheetOpen]);
  useEffect(() => {
    if (!filterSheetOpen) return;
    const body = document.body;
    const scrollY = window.scrollY;
    const previous = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.overflow = 'hidden';
    return () => {
      body.style.position = previous.position;
      body.style.top = previous.top;
      body.style.left = previous.left;
      body.style.right = previous.right;
      body.style.width = previous.width;
      body.style.overflow = previous.overflow;
      window.scrollTo(0, scrollY);
    };
  }, [filterSheetOpen]);
  useEffect(() => {
    if (!sortOpen) return;
    const activeOption = sortMenuRef.current?.querySelector<HTMLButtonElement>(
      '[role="option"][aria-selected="true"]',
    );
    activeOption?.focus();
    function onPointerDown(event: PointerEvent) {
      if (!sortMenuRef.current?.contains(event.target as Node)) setSortOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setSortOpen(false);
        sortTriggerRef.current?.focus();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const options = Array.from(
          sortMenuRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') || [],
        );
        const index = options.indexOf(document.activeElement as HTMLButtonElement);
        const offset = event.key === 'ArrowDown' ? 1 : -1;
        options[(index + offset + options.length) % options.length]?.focus();
        event.preventDefault();
      }
    }
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [sortOpen]);
  return (
    <>
      <CatalogSearch query={query} onQuery={setQuery} onSearch={search} />
      <section className="content catalog" id="catalog">
        <div className="catalog-heading">
          <h1>Shop all</h1>
          <span className="catalog-mobile-count">
            {list.data ? `${list.data.total.toLocaleString('en-US')} products` : 'Products'}
          </span>
        </div>
        <div className="catalog-mobile-controls">
          <button
            type="button"
            className="catalog-mobile-filter-trigger"
            ref={filterTriggerRef}
            aria-haspopup="dialog"
            aria-expanded={filterSheetOpen}
            aria-controls="catalog-filter-sheet"
            onClick={() => {
              setSortOpen(false);
              setFilterSheetOpen(true);
            }}
          >
            <span aria-hidden="true">☷</span> Filters
            {hasActiveFilters && <span className="catalog-mobile-filter-indicator" aria-hidden="true" />}
          </button>
          <div className="catalog-mobile-sort-wrap" ref={sortMenuRef}>
            <button
              type="button"
              className="catalog-mobile-sort-trigger"
              ref={sortTriggerRef}
              aria-haspopup="listbox"
              aria-expanded={sortOpen}
              aria-controls="catalog-mobile-sort-options"
              onClick={() => {
                if (filterSheetRef.current?.open) filterSheetRef.current.close();
                setFilterSheetOpen(false);
                setSortOpen((open) => !open);
              }}
            >
              <span aria-hidden="true">↕</span>
              <span>{activeSortLabel}</span>
              <span className="catalog-mobile-sort-chevron" aria-hidden="true">⌄</span>
            </button>
            {sortOpen && (
            <div id="catalog-mobile-sort-options" className="catalog-mobile-sort-options" role="listbox" aria-label="Sort products">
              {sortOptions.map(([value, label]) => (
                <button
                  type="button"
                  role="option"
                  aria-selected={activeSort === value}
                  className="catalog-mobile-sort-option"
                  key={value}
                  onClick={(event) => {
                    filter('sort', value === 'featured' ? '' : value);
                    setSortOpen(false);
                    sortTriggerRef.current?.focus();
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Home' || event.key === 'End') {
                      event.preventDefault();
                      const options = Array.from(
                        sortMenuRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') || [],
                      );
                      options[event.key === 'Home' ? 0 : options.length - 1]?.focus();
                    }
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            )}
          </div>
        </div>
        <dialog
          id="catalog-filter-sheet"
          ref={filterSheetRef}
          className="catalog-filter-sheet"
          aria-labelledby="catalog-filter-sheet-title"
          onClose={() => setFilterSheetOpen(false)}
          onClick={(event) => {
            if (event.target === filterSheetRef.current) setFilterSheetOpen(false);
          }}
        >
          <div className="catalog-filter-sheet-layout">
            <header className="catalog-filter-sheet-header">
              <div>
                <p className="catalog-mobile-sheet-kicker">Refine your browse</p>
                <h2 id="catalog-filter-sheet-title">Filters</h2>
              </div>
              <button
                type="button"
                className="catalog-filter-sheet-close"
                aria-label="Close filters"
                autoFocus
                onClick={() => setFilterSheetOpen(false)}
              >
                ×
              </button>
            </header>
            <div className="catalog-filter-sheet-body">
              <section className="catalog-filter-sheet-section" aria-labelledby="catalog-sheet-brands">
                <h3 id="catalog-sheet-brands">Brand</h3>
                <div className="catalog-filter-sheet-chips" role="group" aria-label="Brand">
                  <button type="button" className="filter-chip" aria-pressed={!params.get('brandId')} onClick={() => filter('brandId', '')}>All brands</button>
                  {brands.data?.map((brand) => (
                    <button type="button" key={brand.id} className="filter-chip" aria-pressed={params.get('brandId') === brand.id} onClick={() => filter('brandId', brand.id)}>{brand.name}</button>
                  ))}
                </div>
              </section>
              <section className="catalog-filter-sheet-section" aria-labelledby="catalog-sheet-categories">
                <h3 id="catalog-sheet-categories">Category</h3>
                <div className="catalog-filter-sheet-chips" role="group" aria-label="Product category">
                  <button type="button" className="filter-chip" aria-pressed={!params.get('typeId')} onClick={() => filter('typeId', '')}>All categories</button>
                  {types.data?.map((type) => (
                    <button type="button" key={type.id} className="filter-chip" aria-pressed={params.get('typeId') === type.id} onClick={() => filter('typeId', type.id)}>{type.name}</button>
                  ))}
                </div>
              </section>
              {(params.get('brandId') || params.get('typeId')) && (
                <button type="button" className="catalog-filter-sheet-clear" onClick={clearAllFacets}>Clear all</button>
              )}
            </div>
            <footer className="catalog-filter-sheet-footer">
              <button type="button" className="catalog-filter-sheet-show" onClick={() => setFilterSheetOpen(false)}>
                {list.data ? `Show ${list.data.total.toLocaleString('en-US')} products` : 'Show products'}
              </button>
            </footer>
          </div>
        </dialog>
        <div className="catalog-mobile-categories" role="group" aria-label="Filter by category">
          <button type="button" className="filter-chip" aria-pressed={!params.get('typeId')} onClick={() => filter('typeId', '')}>All products</button>
          {types.data?.map((type) => (
            <button type="button" key={type.id} className="filter-chip" aria-pressed={params.get('typeId') === type.id} onClick={() => filter('typeId', type.id)}>{type.name}</button>
          ))}
        </div>
        <div className="filters">
          <div className="filter-chip-groups">
            <section className="filter-chip-group" aria-label="Filter by brand">
              <span className="filter-chip-label">Brand</span>
              <div className="filter-chip-list" role="group" aria-label="Brand">
                <button
                  type="button"
                  className="filter-chip"
                  aria-pressed={!params.get('brandId')}
                  onClick={() => filter('brandId', '')}
                >
                  All brands
                </button>
                {brands.data?.map((brand) => (
                  <button
                    type="button"
                    key={brand.id}
                    className="filter-chip"
                    aria-pressed={params.get('brandId') === brand.id}
                    onClick={() => filter('brandId', brand.id)}
                  >
                    {brand.name}
                  </button>
                ))}
              </div>
            </section>
            <section className="filter-chip-group" aria-label="Filter by category">
              <span className="filter-chip-label">Category</span>
              <div className="filter-chip-list" role="group" aria-label="Product category">
                <button
                  type="button"
                  className="filter-chip"
                  aria-pressed={!params.get('typeId')}
                  onClick={() => filter('typeId', '')}
                >
                  All categories
                </button>
                {types.data?.map((type) => (
                  <button
                    type="button"
                    key={type.id}
                    className="filter-chip"
                    aria-pressed={params.get('typeId') === type.id}
                    onClick={() => filter('typeId', type.id)}
                  >
                    {type.name}
                  </button>
                ))}
              </div>
            </section>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              className="filter-clear"
              onClick={() => {
                const next = new URLSearchParams(params);
                next.delete('brandId');
                next.delete('typeId');
                next.delete('q');
                next.delete('page');
                setQuery('');
                setParams(next);
              }}
            >
              Clear filters <span aria-hidden="true">×</span>
            </button>
          )}
        </div>
        <div className="catalog-toolbar">
          <p aria-live="polite">
            {list.data
              ? `${list.data.total.toLocaleString('en-US')} items`
              : 'Browse the collection'}
          </p>
          <label className="filter-sort">
            Sort by
            <select
              aria-label="Sort by"
              value={params.get('sort') || 'featured'}
              onChange={(event) =>
                filter('sort', event.target.value === 'featured' ? '' : event.target.value)
              }
            >
              <option value="featured">Featured</option>
              <option value="newest">Newest</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="name-asc">Name: A to Z</option>
            </select>
          </label>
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
