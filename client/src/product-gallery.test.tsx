// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ProductGalleryBatch } from './ProductGallery';
import type { Product } from './types';

vi.mock('./components', () => ({
  ProductCard: ({ product }: { product: Product }) => <a href="#product">{product.name}</a>,
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('unmounts distant cards while preserving height, restores them, and retains keyboard focus', () => {
  let update: IntersectionObserverCallback = () => {};
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback) {
        update = callback;
      }
      observe() {}
      unobserve() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    height: 600,
    width: 300,
  } as DOMRect);
  const { container } = render(
    <ProductGalleryBatch items={[{ id: 'one', name: 'Visible product' } as Product]} />,
  );
  const wrapper = container.firstElementChild!;
  const visibility = (near: boolean) =>
    act(() =>
      update(
        [{ target: wrapper, isIntersecting: near } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      ),
    );
  expect(screen.getByText('Visible product')).toBeTruthy();
  visibility(false);
  expect(screen.queryByText('Visible product')).toBeNull();
  expect((wrapper as HTMLElement).style.height).toBe('600px');
  visibility(true);
  const link = screen.getByText('Visible product');
  link.focus();
  visibility(false);
  expect(document.activeElement).toBe(link);
  expect(screen.getByText('Visible product')).toBeTruthy();
});
