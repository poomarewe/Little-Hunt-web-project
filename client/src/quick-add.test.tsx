// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { ProductCard } from './components';
import { NotificationProvider } from './notifications';
import { SessionProvider, useSession } from './session';
const product = {
  id: 'product',
  name: 'Mockup',
  sku: 'sample',
  description: '',
  price: '100',
  brandId: 'brand',
  typeId: 'type',
  brandName: 'Brand',
  typeName: 'Type',
  imageUrl: '/sample.webp',
};
const reply = (data: unknown, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => data,
});
function Probe() {
  const session = useSession();
  return (
    <>
      <output aria-label="route">{useLocation().pathname}</output>
      <output aria-label="cart count">{session.cartCount}</output>
    </>
  );
}
function show() {
  render(
    <MemoryRouter initialEntries={['/home']}>
      <NotificationProvider>
        <SessionProvider>
          <ProductCard product={product} />
          <Probe />
        </SessionProvider>
      </NotificationProvider>
    </MemoryRouter>,
  );
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
describe('quick add to cart', () => {
  it('updates the badge before the request completes, blocks double clicks and stays on the gallery', async () => {
    let finish: (value: unknown) => void = () => {};
    let saved = 0;
    const fetch = vi.fn().mockImplementation((path: string) => {
      if (path === '/api/auth/me')
        return Promise.resolve(reply({ id: 'member', name: 'Member', role: 'member' }));
      if (path === '/api/cart') return Promise.resolve(reply({ quantity: saved }));
      return new Promise((resolve) => {
        finish = (value) => {
          saved = 1;
          resolve(value);
        };
      });
    });
    vi.stubGlobal('fetch', fetch);
    show();
    const button = screen.getByRole('button', { name: 'Add to cart Mockup' });
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
    fireEvent.click(button);
    fireEvent.click(button);
    expect(screen.getByLabelText('cart count').textContent).toBe('1');
    expect(fetch.mock.calls.filter(([path]) => path === '/api/cart/items')).toHaveLength(1);
    expect(screen.queryByText('Added to cart.')).toBeNull();
    await act(async () => finish(reply({})));
    await screen.findByText('Added to cart.');
    expect(screen.getByLabelText('cart count').textContent).toBe('1');
    expect(screen.getByLabelText('route').textContent).toBe('/home');
  });
  it('rolls back the optimistic badge on failure and permits retry', async () => {
    let finish: (value: unknown) => void = () => {};
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((path: string) => {
        if (path === '/api/auth/me')
          return Promise.resolve(reply({ id: 'member', name: 'Member', role: 'member' }));
        if (path === '/api/cart') return Promise.resolve(reply({ quantity: 0 }));
        return new Promise((resolve) => {
          finish = resolve;
        });
      }),
    );
    show();
    const button = screen.getByRole('button', { name: 'Add to cart Mockup' });
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
    fireEvent.click(button);
    expect(screen.getByLabelText('cart count').textContent).toBe('1');
    await act(async () => finish(reply({ message: 'ไม่สามารถAdd productได้' }, 503)));
    await screen.findByText('ไม่สามารถAdd productได้');
    expect(screen.getByLabelText('cart count').textContent).toBe('0');
    expect(button.hasAttribute('disabled')).toBe(false);
  });
  it('routes guests to login without posting and hides the action from admins', async () => {
    const fetch = vi.fn().mockResolvedValue(reply({ message: 'Login required' }, 401));
    vi.stubGlobal('fetch', fetch);
    show();
    const button = screen.getByRole('button', { name: 'Add to cart Mockup' });
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
    fireEvent.click(button);
    expect(screen.getByLabelText('route').textContent).toBe('/login');
    expect(fetch.mock.calls.some(([path]) => path === '/api/cart/items')).toBe(false);
    cleanup();
    fetch.mockResolvedValue(reply({ id: 'admin', name: 'Admin', role: 'admin' }));
    show();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Add to cart Mockup' })).toBeNull(),
    );
  });
});
