// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ProductCard } from './components';
import { NotificationProvider } from './notifications';
import { SessionProvider, useSession } from './session';
import { CartPage } from './pages/Orders';
import { ProductDetail } from './pages/ProductDetail';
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
function show(initialEntry = '/home') {
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <NotificationProvider>
        <SessionProvider>
          <Routes>
            <Route path="/home" element={<ProductCard product={product} />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/products/:id" element={<ProductDetail />} />
          </Routes>
          <Link to="/cart">Open cart</Link>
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
  it('adds the selected detail-page quantity without an Adding label or disabled purchase button', async () => {
    let finish: (value: unknown) => void = () => {};
    let saved = false;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((path: string, options?: RequestInit) => {
        if (path === '/api/auth/me')
          return Promise.resolve(reply({ id: 'member', name: 'Member', role: 'member' }));
        if (path === '/api/products/product') return Promise.resolve(reply(product));
        if (options?.method === 'POST')
          return new Promise((resolve) => {
            finish = (value) => {
              saved = true;
              resolve(value);
            };
          });
        return Promise.resolve(
          reply({ id: null, status: 'draft', items: [], quantity: saved ? 2 : 0, total: '0.00' }),
        );
      }),
    );
    show('/products/product');
    const button = await screen.findByRole('button', { name: 'Add to cart' });
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '2' } });
    fireEvent.click(button);
    expect(screen.getByLabelText('cart count').textContent).toBe('2');
    expect(screen.getByText('Added to cart.')).toBeTruthy();
    expect(screen.queryByText('Adding…')).toBeNull();
    expect(button.hasAttribute('disabled')).toBe(false);
    await act(async () => finish(reply({})));
  });
  it('shows each notification and badge immediately while rapid additions save in the background', async () => {
    const finishes: ((value: unknown) => void)[] = [];
    let saved = 0;
    const fetch = vi.fn().mockImplementation((path: string) => {
      if (path === '/api/auth/me')
        return Promise.resolve(reply({ id: 'member', name: 'Member', role: 'member' }));
      if (path === '/api/cart')
        return Promise.resolve(
          reply({ id: 'cart', status: 'draft', items: [], total: '0.00', quantity: saved }),
        );
      return new Promise((resolve) => {
        finishes.push((value) => {
          saved++;
          resolve(value);
        });
      });
    });
    vi.stubGlobal('fetch', fetch);
    show();
    const button = screen.getByRole('button', { name: 'Add to cart Mockup' });
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
    fireEvent.click(button);
    fireEvent.click(button);
    expect(screen.getByLabelText('cart count').textContent).toBe('2');
    expect(fetch.mock.calls.filter(([path]) => path === '/api/cart/items')).toHaveLength(2);
    expect(screen.getAllByText('Added to cart.')).toHaveLength(2);
    expect(screen.queryByText('Adding…')).toBeNull();
    expect(button.hasAttribute('disabled')).toBe(false);
    await act(async () => finishes.forEach((finish) => finish(reply({}))));
    expect(screen.getByLabelText('cart count').textContent).toBe('2');
    expect(screen.getByLabelText('route').textContent).toBe('/home');
  });
  it('rolls back the optimistic badge on failure and permits retry', async () => {
    let finish: (value: unknown) => void = () => {};
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((path: string) => {
        if (path === '/api/auth/me')
          return Promise.resolve(reply({ id: 'member', name: 'Member', role: 'member' }));
        if (path === '/api/cart')
          return Promise.resolve(
            reply({ id: null, status: 'draft', items: [], total: '0.00', quantity: 0 }),
          );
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
    await screen.findByText(/This addition was undone/);
    expect(screen.getByLabelText('cart count').textContent).toBe('0');
    expect(button.hasAttribute('disabled')).toBe(false);
  });
  it('keeps pending items visible after navigating to cart and reports a background failure', async () => {
    let finish: (value: unknown) => void = () => {};
    const fetch = vi.fn().mockImplementation((path: string, options?: RequestInit) => {
      if (path === '/api/auth/me')
        return Promise.resolve(reply({ id: 'member', name: 'Member', role: 'member' }));
      if (options?.method === 'POST')
        return new Promise((resolve) => {
          finish = resolve;
        });
      return Promise.resolve(
        reply({ id: null, status: 'draft', items: [], quantity: 0, total: '0.00' }),
      );
    });
    vi.stubGlobal('fetch', fetch);
    show();
    const button = screen.getByRole('button', { name: 'Add to cart Mockup' });
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
    fireEvent.click(button);
    fireEvent.click(screen.getByRole('link', { name: 'Open cart' }));
    expect(await screen.findByRole('button', { name: 'Increase quantity Mockup' })).toBeTruthy();
    expect(screen.queryByText('Your cart is empty')).toBeNull();
    expect(screen.getByRole('button', { name: 'Place order' }).hasAttribute('disabled')).toBe(true);
    await act(async () => finish(reply({ message: 'Connection lost' }, 503)));
    await screen.findByText(/Connection lost.*This addition was undone/);
    await screen.findByText('Your cart is empty');
    expect(screen.getByLabelText('cart count').textContent).toBe('0');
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
