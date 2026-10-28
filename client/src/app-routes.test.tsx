// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from './App';

beforeEach(() => {
  window.scrollTo = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      if (input === '/api/auth/me')
        return { ok: false, status: 401, json: async () => ({ message: 'Please sign in.' }) };
      return {
        ok: true,
        status: 200,
        json: async () =>
          input.startsWith('/api/products?') ? { items: [], total: 0, page: 1, pageSize: 12 } : [],
      };
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('opens lazy sign-in and registration routes and can return to the eager shop', async () => {
  window.history.replaceState(null, '', '/login');
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeTruthy();
  fireEvent.click(
    within(screen.getByRole('region', { name: 'Sign in' })).getByRole('link', { name: 'Sign up' }),
  );
  expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeTruthy();
  expect(screen.getByLabelText('Confirm password')).toBeTruthy();
  fireEvent.click(
    within(screen.getByRole('region', { name: 'Sign up' })).getByRole('link', {
      name: 'Back to home',
    }),
  );
  expect(await screen.findByRole('heading', { name: 'Shop all' })).toBeTruthy();
  await waitFor(() => expect(document.title).toBe('Shop everyday favorites | little haunt'));
});

it('keeps private cart routes behind the guest guard', async () => {
  window.history.replaceState(null, '', '/cart');
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeTruthy();
  expect(window.location.pathname).toBe('/login');
});

it('opens a lazy information page directly', async () => {
  window.history.replaceState(null, '', '/policy');
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Shop policy' })).toBeTruthy();
  expect(screen.queryByRole('status', { name: 'Loading page' })).toBeNull();
});

it('keeps the unified admin workspace behind the administrator guard', async () => {
  window.history.replaceState(null, '', '/admin');
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeTruthy();
  expect(window.location.pathname).toBe('/login');
  expect(
    vi.mocked(fetch).mock.calls.some(([url]) => String(url).includes('/admin/dashboard')),
  ).toBe(false);
});
