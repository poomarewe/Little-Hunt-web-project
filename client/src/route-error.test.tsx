// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';

vi.mock('./pages/ShopInformation', () => {
  throw new Error('Simulated chunk download failure');
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('keeps navigation usable when a page download fails and recovers on another route', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  window.scrollTo = vi.fn();
  window.history.replaceState(null, '', '/policy');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => ({
      ok: input !== '/api/auth/me',
      status: input === '/api/auth/me' ? 401 : 200,
      json: async () =>
        input === '/api/auth/me'
          ? { message: 'Please sign in.' }
          : input.startsWith('/api/products?')
            ? { items: [], total: 0, page: 1, pageSize: 12 }
            : [],
    })),
  );
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Unable to open this page' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Reload page' })).toBeTruthy();
  fireEvent.click(within(screen.getByRole('banner')).getByRole('link', { name: 'little haunt Home' }));
  expect(await screen.findByRole('heading', { name: 'Shop all' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Unable to open this page' })).toBeNull();
});
