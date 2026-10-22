import { useEffect, useRef, useState } from 'react';
import { api, cachedResource } from './api';
import type { ProductList, Product } from './types';

const seedKey = 'little-haunt:catalog-session';
let fallbackSeed: string | undefined;
export function catalogSessionSeed() {
  try {
    const stored = sessionStorage.getItem(seedKey);
    if (stored && /^[a-zA-Z0-9_-]{1,64}$/.test(stored)) return stored;
    const seed = crypto.randomUUID();
    sessionStorage.setItem(seedKey, seed);
    return seed;
  } catch {
    return (fallbackSeed ||= crypto.randomUUID());
  }
}
export interface ProductBatch {
  key: number;
  items: Product[];
}

export function useProductFeed(filterKey: string) {
  const [seed] = useState(catalogSessionSeed);
  const pathFor = (page: number) => {
    const params = new URLSearchParams(filterKey);
    params.set('page', String(page));
    params.set('seed', seed);
    return `/products?${params}`;
  };
  const [cursor, setCursor] = useState({ key: filterKey, step: 0 });
  const step = cursor.key === filterKey ? cursor.step : 0;
  const [version, setVersion] = useState(0);
  const pages = useRef({ key: filterKey, totalPages: 1, cache: new Map<string, ProductList>() });
  const initial = cachedResource<ProductList>(pathFor(1));
  const [state, setState] = useState<{
    key: string;
    data?: ProductList;
    batches: ProductBatch[];
    loading: boolean;
    error: string;
  }>({
    key: filterKey,
    data: initial,
    batches: initial ? [{ key: 0, items: initial.items }] : [],
    loading: true,
    error: '',
  });
  const pending = useRef(false);
  useEffect(() => {
    if (pages.current.key !== filterKey)
      pages.current = { key: filterKey, totalPages: 1, cache: new Map() };
    const page = (step % pages.current.totalPages) + 1;
    const path = pathFor(page);
    const controller = new AbortController();
    pending.current = true;
    setState((current) => ({
      ...current,
      key: filterKey,
      data: current.key === filterKey ? current.data : undefined,
      batches: current.key === filterKey ? current.batches : [],
      loading: true,
      error: '',
    }));
    // Reuse read pages when the gallery loops instead of querying the database again.
    const cached = pages.current.cache.get(path);
    void (cached ? Promise.resolve(cached) : api<ProductList>(path, { signal: controller.signal }))
      .then((result) => {
        if (controller.signal.aborted) return;
        pages.current.totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));
        pages.current.cache.set(path, result);
        setState((current) => {
          const previous = current.key === filterKey && step > 0 ? current.batches : [];
          const batch = { key: step, items: result.items };
          const batches = previous.some((item) => item.key === step)
            ? previous.map((item) => (item.key === step ? batch : item))
            : [...previous, batch];
          const unique = new Map(
            (current.key === filterKey && step > 0 ? current.data?.items || [] : []).map((item) => [
              item.id,
              item,
            ]),
          );
          result.items.forEach((item) => unique.set(item.id, item));
          return {
            key: filterKey,
            data: { ...result, items: [...unique.values()] },
            batches,
            loading: false,
            error: '',
          };
        });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState((current) => ({
            ...current,
            loading: false,
            error: error instanceof Error ? error.message : 'Unable to connect. Please try again.',
          }));
      })
      .finally(() => {
        if (!controller.signal.aborted) pending.current = false;
      });
    return () => controller.abort();
  }, [filterKey, step, version, seed]);
  const current =
    state.key === filterKey
      ? state
      : { key: filterKey, data: undefined, batches: [], loading: true, error: '' };
  return {
    ...current,
    refresh: () => setVersion((value) => value + 1),
    loadMore: () => {
      if (pending.current || current.loading || !current.data || current.data.total === 0) return;
      pending.current = true;
      setCursor({ key: filterKey, step: step + 1 });
    },
  };
}
