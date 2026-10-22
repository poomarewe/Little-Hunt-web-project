// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import CatalogAutoLoad from './CatalogAutoLoad';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it('loads once near the bottom, waits for the batch, then arms again without a button', () => {
  const callbacks: IntersectionObserverCallback[] = [];
  const disconnect = vi.fn();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback) {
        callbacks.push(callback);
      }
      observe() {}
      disconnect = disconnect;
    },
  );
  const onLoad = vi.fn();
  const { rerender } = render(
    <CatalogAutoLoad enabled loading={false} generation={1} onLoad={onLoad} />,
  );
  const signal = (index: number, near: boolean) =>
    act(() =>
      callbacks[index](
        [{ isIntersecting: near } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      ),
    );
  signal(0, false);
  expect(onLoad).not.toHaveBeenCalled();
  signal(0, true);
  signal(0, true);
  expect(onLoad).toHaveBeenCalledOnce();
  expect(screen.queryByRole('button')).toBeNull();
  rerender(<CatalogAutoLoad enabled loading generation={1} onLoad={onLoad} />);
  expect(screen.getByRole('status').textContent).toBe('Loading more…');
  signal(0, true);
  expect(onLoad).toHaveBeenCalledOnce();
  rerender(<CatalogAutoLoad enabled loading={false} generation={2} onLoad={onLoad} />);
  signal(1, true);
  expect(onLoad).toHaveBeenCalledTimes(2);
  rerender(<CatalogAutoLoad enabled={false} loading={false} generation={2} onLoad={onLoad} />);
  signal(1, true);
  expect(onLoad).toHaveBeenCalledTimes(2);
  expect(disconnect).toHaveBeenCalledTimes(2);
});
