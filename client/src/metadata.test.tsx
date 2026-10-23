// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter } from 'react-router-dom';
import { PageMetadata, setPageMetadata } from './metadata';

afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
});

it('updates page titles and excludes checkout and filtered results from indexing', () => {
  render(
    <MemoryRouter initialEntries={['/home']}>
      <PageMetadata />
      <Link to="/cart">Cart</Link>
      <Link to="/home?q=candle">Search</Link>
      <Link to="/guidelines">Guidelines</Link>
    </MemoryRouter>,
  );
  expect(document.title).toBe('Shop everyday favorites | little haunt');
  fireEvent.click(screen.getByText('Cart'));
  expect(document.title).toBe('Shopping cart | little haunt');
  expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
    'noindex, follow',
  );
  fireEvent.click(screen.getByText('Search'));
  expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
    'https://web.harn.fun/home',
  );
  expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
    'noindex, follow',
  );
  fireEvent.click(screen.getByText('Guidelines'));
  expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain(
    'index, follow',
  );
  expect(document.querySelectorAll('script[type="application/ld+json"]')).toHaveLength(1);
  expect(document.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
});

it('sets product metadata and resolves product photos against the public domain', () => {
  setPageMetadata(
    'Candle | little haunt',
    'A warm amber candle.',
    '/products/candle',
    true,
    '/api/uploads/candle.webp',
  );
  expect(document.title).toBe('Candle | little haunt');
  expect(document.querySelector('meta[property="og:image"]')?.getAttribute('content')).toBe(
    'https://web.harn.fun/api/uploads/candle.webp',
  );
  expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
    'A warm amber candle.',
  );
});
