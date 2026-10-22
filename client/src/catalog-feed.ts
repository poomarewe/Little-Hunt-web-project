import { useEffect, useRef, useState } from 'react';
import { api, cachedResource } from './api';
import type { ProductList } from './types';

export function useProductFeed(filterKey: string) {
  const firstPagePath = (key: string) => {
    const params = new URLSearchParams(key);
    params.set('page', '1');
    return `/products?${params}`;
  };
  const [cursor, setCursor] = useState({ key: filterKey, page: 1 });
  const page = cursor.key === filterKey ? cursor.page : 1;
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{
    key: string;
    data?: ProductList;
    loading: boolean;
    error: string;
  }>({
    key: filterKey,
    data: cachedResource<ProductList>(firstPagePath(filterKey)),
    loading: true,
    error: '',
  });
  const pending = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    pending.current = true;
    setState((current) => ({
      key: filterKey,
      data:
        current.key === filterKey
          ? current.data
          : cachedResource<ProductList>(firstPagePath(filterKey)),
      loading: true,
      error: '',
    }));
    const params = new URLSearchParams(filterKey);
    params.set('page', String(page));
    void api<ProductList>(`/products?${params}`, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        setState((current) => {
          const previous = page > 1 && current.key === filterKey ? current.data?.items || [] : [];
          const items = Array.from(
            new Map([...previous, ...result.items].map((item) => [item.id, item])).values(),
          );
          return { key: filterKey, data: { ...result, items }, loading: false, error: '' };
        });
      })
      .catch((error: unknown) => {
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
  }, [filterKey, page, version]);
  const current =
    state.key === filterKey
      ? state
      : {
          key: filterKey,
          data: cachedResource<ProductList>(firstPagePath(filterKey)),
          loading: true,
          error: '',
        };
  return {
    ...current,
    refresh: () => setVersion((value) => value + 1),
    loadMore: () => {
      if (
        pending.current ||
        current.loading ||
        !current.data ||
        current.data.items.length >= current.data.total
      )
        return;
      pending.current = true;
      setCursor({ key: filterKey, page: current.data.page + 1 });
    },
  };
}
