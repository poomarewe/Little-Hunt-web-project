// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { catalogSessionSeed, useProductFeed } from './catalog-feed';
const product = (id: number) => ({ id: String(id), name: `Mockup ${id}`, price: '100' });
const response = (data: unknown, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => data,
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
describe('load more gallery', () => {
  it('loads the actual catalog, blocks duplicate clicks and loops using cached pages', async () => {
    const fetch = vi.fn().mockImplementation(async (url: string) => {
      const page = Number(new URL(url, 'http://localhost').searchParams.get('page'));
      return response({
        items: Array.from({ length: Math.min(12, 50 - (page - 1) * 12) }, (_, i) =>
          product((page - 1) * 12 + i),
        ),
        total: 50,
        page,
        pageSize: 12,
      });
    });
    vi.stubGlobal('fetch', fetch);
    const { result } = renderHook(() => useProductFeed(''));
    await waitFor(() => expect(result.current.data?.items).toHaveLength(12));
    for (const count of [24, 36, 48, 50]) {
      act(() => {
        result.current.loadMore();
        result.current.loadMore();
      });
      await waitFor(() => expect(result.current.data?.items).toHaveLength(count));
    }
    expect(new Set(result.current.data!.items.map((item) => item.id)).size).toBe(50);
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.batches).toHaveLength(6));
    expect(result.current.batches[5].items).toEqual(result.current.batches[0].items);
    expect(result.current.data!.items).toHaveLength(50);
    expect(fetch).toHaveBeenCalledTimes(5);
    const seeds = fetch.mock.calls.map(([url]) =>
      new URL(url, 'http://localhost').searchParams.get('seed'),
    );
    expect(new Set(seeds).size).toBe(1);
    expect(seeds[0]).toBeTruthy();
  });
  it('keeps the same shuffle seed within a session and changes it for a new session', () => {
    sessionStorage.clear();
    const first = catalogSessionSeed();
    expect(catalogSessionSeed()).toBe(first);
    sessionStorage.clear();
    expect(catalogSessionSeed()).not.toBe(first);
  });
  it('cycles a catalog smaller than a page without extra requests', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        response({ items: [product(1), product(2), product(3)], total: 3, page: 1, pageSize: 12 }),
      );
    vi.stubGlobal('fetch', fetch);
    const { result } = renderHook(() => useProductFeed('q=small-loop'));
    await waitFor(() => expect(result.current.batches).toHaveLength(1));
    for (const expected of [2, 3, 4]) {
      act(() => result.current.loadMore());
      await waitFor(() => expect(result.current.batches).toHaveLength(expected));
    }
    expect(fetch).toHaveBeenCalledOnce();
  });
  it('does not loop empty filter results', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(response({ items: [], total: 0, page: 1, pageSize: 12 }));
    vi.stubGlobal('fetch', fetch);
    const { result } = renderHook(() => useProductFeed('q=empty-loop'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => result.current.loadMore());
    expect(fetch).toHaveBeenCalledOnce();
  });
  it('keeps loaded tiles on failure and retries the same page', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(response({ items: [product(1)], total: 2, page: 1, pageSize: 1 }))
        .mockResolvedValueOnce(response({ message: 'Connection interrupted' }, 503))
        .mockResolvedValueOnce(response({ message: 'Connection interrupted' }, 503))
        .mockResolvedValueOnce(response({ items: [product(2)], total: 2, page: 2, pageSize: 1 })),
    );
    const { result } = renderHook(() => useProductFeed(''));
    await waitFor(() => expect(result.current.data?.items).toHaveLength(1));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.error).toBe('Connection interrupted'));
    expect(result.current.data?.items).toHaveLength(1);
    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.data?.items).toHaveLength(2));
    expect(result.current.error).toBe('');
  });
  it('resets to page one on filter changes and ignores stale responses', async () => {
    let finishOld: (value: unknown) => void = () => {};
    const fetch = vi.fn().mockImplementation((url: string) =>
      url.includes('q=old')
        ? new Promise((resolve) => {
            finishOld = resolve;
          })
        : Promise.resolve(response({ items: [product(99)], total: 1, page: 1, pageSize: 12 })),
    );
    vi.stubGlobal('fetch', fetch);
    const { result, rerender } = renderHook(({ query }) => useProductFeed(query), {
      initialProps: { query: 'q=old' },
    });
    rerender({ query: 'q=new' });
    await waitFor(() => expect(result.current.data?.items[0].id).toBe('99'));
    await act(async () =>
      finishOld(response({ items: [product(1)], total: 1, page: 1, pageSize: 12 })),
    );
    expect(result.current.data?.items[0].id).toBe('99');
    expect(fetch.mock.calls[1][0]).toContain('q=new&page=1');
  });
});
