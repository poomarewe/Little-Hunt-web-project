// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { api, cachedResource, prefetchResource, useResource, useAction } from './api';
const reply = (data: unknown, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => data,
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
describe('responsive data feedback', () => {
  it('retains content during background refresh and ignores an obsolete route response', async () => {
    let finish: (value: unknown) => void = () => {};
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(reply({ name: 'Original' }))
        .mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              finish = resolve;
            }),
        )
        .mockResolvedValueOnce(reply({ name: 'New route' })),
    );
    const { result, rerender } = renderHook(({ path }) => useResource<{ name: string }>(path), {
      initialProps: { path: '/orders/refresh-test' },
    });
    await waitFor(() => expect(result.current.data?.name).toBe('Original'));
    act(() => result.current.refresh());
    expect(result.current.data?.name).toBe('Original');
    expect(result.current.loading).toBe(false);
    expect(result.current.refreshing).toBe(true);
    rerender({ path: '/orders/other' });
    await waitFor(() => expect(result.current.data?.name).toBe('New route'));
    await act(async () => finish(reply({ name: 'Obsolete' })));
    expect(result.current.data?.name).toBe('New route');
  });
  it('uses prefetched public content immediately and revalidates it', async () => {
    let finish: (value: unknown) => void = () => {};
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(reply({ name: 'Prefetched' }))
        .mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              finish = resolve;
            }),
        ),
    );
    await prefetchResource('/products/prefetch-test');
    const { result } = renderHook(() => useResource<{ name: string }>('/products/prefetch-test'));
    expect(result.current.data?.name).toBe('Prefetched');
    expect(result.current.loading).toBe(false);
    await act(async () => finish(reply({ name: 'Latest' })));
    expect(result.current.data?.name).toBe('Latest');
  });
  it('never caches private cart data and invalidates public cache after a write', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply({ quantity: 2 })));
    await api('/cart');
    expect(cachedResource('/cart')).toBeUndefined();
    await api('/products/cache-test');
    expect(cachedResource('/products/cache-test')).toBeTruthy();
    await api('/products/cache-test', { method: 'PUT', body: '{}' });
    expect(cachedResource('/products/cache-test')).toBeUndefined();
  });
  it('blocks duplicate saves and reports success only when the request completes', async () => {
    let finish: () => void = () => {};
    const work = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const { result } = renderHook(() => useAction());
    act(() => {
      void result.current.run(work, 'Saved');
      void result.current.run(work, 'Saved');
    });
    expect(work).toHaveBeenCalledOnce();
    expect(result.current.busy).toBe(true);
    expect(result.current.success).toBe('');
    await act(async () => finish());
    expect(result.current.busy).toBe(false);
    expect(result.current.success).toBe('Saved');
  });
});
