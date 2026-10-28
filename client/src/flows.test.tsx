// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render as renderUI,
  screen,
  within,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { Catalog } from './pages/Catalog';
import { AuthPage, Profile } from './pages/Account';
import { CartPage } from './pages/Orders';
import { ProductCard } from './components';
import { NotificationProvider } from './notifications';
import type { ReactNode } from 'react';
function render(ui: ReactNode) {
  return renderUI(<NotificationProvider>{ui}</NotificationProvider>);
}
import { AdminMembers } from './pages/Admin';
import { SessionProvider } from './session';
// jsdom does not implement scrolling; the browser flow is verified separately.
Element.prototype.scrollIntoView = vi.fn();
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function respond(data: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => data };
}
function AccountProbe() {
  const location = useLocation();
  return <output aria-label="current page">{location.pathname}</output>;
}
describe('shop UI flows', () => {
  it('shows loading, connects the hero search and displays an empty result', async () => {
    const fetch = vi
      .fn()
      .mockImplementation(async (path: string) =>
        path.startsWith('/api/products')
          ? respond({ items: [], total: 0, page: 1, pageSize: 12 })
          : respond([]),
      );
    vi.stubGlobal('fetch', fetch);
    render(
      <MemoryRouter>
        <Catalog />
      </MemoryRouter>,
    );
    expect(screen.getByText('Loading…')).toBeTruthy();
    await screen.findByText('No products found. Try another search or filter.');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'pumpkin' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    await waitFor(() =>
      expect(fetch.mock.calls.some((call) => call[0].includes('q=pumpkin'))).toBe(true),
    );
  });
  it('keeps catalog filters, result counts and pagination connected', async () => {
    let reachBottom = () => {};
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(private callback: IntersectionObserverCallback) {}
        observe(element: Element) {
          if (element.classList.contains('catalog-auto-load'))
            reachBottom = () =>
              this.callback(
                [{ target: element, isIntersecting: true } as IntersectionObserverEntry],
                {} as IntersectionObserver,
              );
        }
        unobserve() {}
        disconnect() {}
      },
    );
    const fetch = vi.fn().mockImplementation(async (path: string) => {
      if (path === '/api/auth/me') return respond({ message: 'Sign in' }, 401);
      if (path.startsWith('/api/products'))
        return respond({
          items: [
            {
              id: 'sample-product',
              name: 'Product',
              price: '100',
              brandName: 'Sample',
              typeName: 'Sample',
              imageUrl: null,
              brandId: 'sample',
              typeId: 'sample',
              sku: 'SAMPLE',
              description: '',
            },
          ],
          total: 25,
          page: Number(new URL(path, 'http://localhost').searchParams.get('page')),
          pageSize: 12,
        });
      return respond([{ id: 'sample', name: 'Sample' }]);
    });
    vi.stubGlobal('fetch', fetch);
    render(
      <MemoryRouter>
        <SessionProvider>
          <Catalog />
        </SessionProvider>
      </MemoryRouter>,
    );
    await screen.findByText('25 items');
    expect(screen.getByRole('heading', { name: 'Shop all' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Filters/ }));
    const filterSheet = document.getElementById('catalog-filter-sheet');
    expect(filterSheet).toBeTruthy();
    fireEvent.click(
      within(within(filterSheet as HTMLElement).getByRole('group', { name: 'Brand' })).getByRole(
        'button',
        { name: 'Sample' },
      ),
    );
    await waitFor(() =>
      expect(fetch.mock.calls.some(([path]) => path.includes('brandId=sample'))).toBe(true),
    );
    fireEvent.click(
      within(
        within(filterSheet as HTMLElement).getByRole('group', { name: 'Product category' }),
      ).getByRole('button', { name: 'Sample' }),
    );
    await waitFor(() =>
      expect(fetch.mock.calls.some(([path]) => path.includes('typeId=sample'))).toBe(true),
    );
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
    await waitFor(() => {
      act(() => reachBottom());
      expect(
        fetch.mock.calls.some(
          ([path]) =>
            path.includes('page=2') &&
            path.includes('brandId=sample') &&
            path.includes('typeId=sample'),
        ),
      ).toBe(true);
    });
  });
  it('keeps cart quantity and remove controls connected', async () => {
    const fetch = vi.fn().mockImplementation(async (path: string) => {
      if (path === '/api/auth/me')
        return respond({
          id: 'member',
          name: 'Member',
          email: 'member@example.test',
          role: 'member',
          status: 'active',
          photoUrl: null,
        });
      if (path === '/api/cart')
        return respond({
          id: 'cart',
          items: [
            {
              productId: 'sample',
              name: 'Productทดสอบ',
              imageUrl: null,
              quantity: 2,
              price: '100',
              subtotal: '200',
            },
          ],
          quantity: 2,
          total: '200',
        });
      return respond({});
    });
    vi.stubGlobal('fetch', fetch);
    render(
      <MemoryRouter>
        <SessionProvider>
          <CartPage />
        </SessionProvider>
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Increase quantity Productทดสอบ' }));
    await waitFor(() =>
      expect(
        fetch.mock.calls.some(
          ([path, options]) =>
            path === '/api/cart/items/sample' &&
            options?.method === 'PATCH' &&
            JSON.parse(options.body).quantity === 3,
        ),
      ).toBe(true),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Remove' }).hasAttribute('disabled')).toBe(false),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() =>
      expect(
        fetch.mock.calls.some(
          ([path, options]) => path === '/api/cart/items/sample' && options?.method === 'DELETE',
        ),
      ).toBe(true),
    );
  });
  it('keeps gallery tiles accessible and replaces failed images with a placeholder', () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond({ message: 'Please sign in.' }, 401)));
    render(
      <MemoryRouter>
        <SessionProvider>
          <ProductCard
            product={{
              id: 'gallery',
              sku: 'gallery',
              name: 'Productภาพแนวตั้ง',
              description: '',
              price: '100',
              brandId: 'brand',
              typeId: 'type',
              brandName: 'Brand',
              typeName: 'Category',
              imageUrl: '/missing.webp',
            }}
          />
        </SessionProvider>
      </MemoryRouter>,
    );
    const tile = screen.getByRole('link', { name: 'Productภาพแนวตั้ง ฿100.00' });
    expect(tile.getAttribute('href')).toBe('/products/gallery');
    fireEvent.error(screen.getByRole('img', { name: 'Productภาพแนวตั้ง' }));
    expect(screen.getByLabelText('No image available')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Productภาพแนวตั้ง' })).toBeTruthy();
  });
  it('shows catalog errors and supports retry', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockImplementation(async (path: string) =>
          path.startsWith('/api/products')
            ? respond({ message: 'Database unavailable' }, 503)
            : respond([]),
        ),
    );
    render(
      <MemoryRouter initialEntries={['/home?q=error-flow']}>
        <SessionProvider>
          <Catalog />
        </SessionProvider>
      </MemoryRouter>,
    );
    await screen.findByRole('alert');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
  it('shows a login error without navigating or treating the user as authenticated', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockImplementation(async (path: string) =>
          respond(
            { message: path.endsWith('/me') ? 'Please sign in.' : 'Incorrect email or password.' },
            401,
          ),
        ),
    );
    render(
      <MemoryRouter>
        <SessionProvider>
          <AuthPage />
        </SessionProvider>
      </MemoryRouter>,
    );
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'invalid' } });
    expect(screen.getByRole('alert').textContent).toBe('Enter a valid email address.');
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'member@example.test' } });
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('Incorrect email or password.')).toBeTruthy();
  });
  it('checks password confirmation and submits only registration fields', async () => {
    const fetch = vi
      .fn()
      .mockImplementation(async (path: string) =>
        path === '/api/auth/register'
          ? respond({}, 201)
          : respond({ message: 'Please sign in.' }, 401),
      );
    vi.stubGlobal('fetch', fetch);
    render(
      <MemoryRouter initialEntries={['/register']}>
        <SessionProvider>
          <AuthPage register />
          <AccountProbe />
        </SessionProvider>
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Test member' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'preview@example.test' } });
    fireEvent.change(screen.getByLabelText('Password', { exact: true }), {
      target: { value: 'Preview-Password123' },
    });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'different-password' },
    });
    expect(screen.getByRole('alert').textContent).toBe('Passwords do not match.');
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));
    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      'Passwords do not match.',
    );
    expect(fetch.mock.calls.some(([path]) => path === '/api/auth/register')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText('Password', { exact: true }).getAttribute('type')).toBe('text');
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'Preview-Password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));
    await waitFor(() => expect(screen.getByLabelText('current page').textContent).toBe('/login'));
    const request = fetch.mock.calls.find(([path]) => path === '/api/auth/register');
    expect(JSON.parse(request![1].body)).toEqual({
      name: 'Test member',
      email: 'preview@example.test',
      password: 'Preview-Password123',
    });
  });
  it.each(['member', 'admin'])(
    'keeps %s account actions and logout accessible on the account page',
    async (role) => {
      const fetch = vi.fn().mockImplementation(async (path: string) => {
        if (path === '/api/auth/me')
          return respond({
            id: 'preview',
            name: 'NameEnglishที่ยาวเพื่อทดสอบการShowingผล',
            email: 'preview@example.test',
            role,
            status: 'active',
            photoUrl: null,
          });
        if (path === '/api/cart') return respond({ quantity: 2 });
        return respond({}, 204);
      });
      vi.stubGlobal('fetch', fetch);
      render(
        <MemoryRouter initialEntries={['/profile']}>
          <SessionProvider>
            <Profile />
            <AccountProbe />
          </SessionProvider>
        </MemoryRouter>,
      );
      await screen.findByText('preview@example.test');
      if (role === 'admin') {
        expect(screen.getByRole('link', { name: 'Manage products' }).getAttribute('href')).toBe(
          '/admin/products',
        );
        expect(screen.getByRole('link', { name: 'Manage members' }).getAttribute('href')).toBe(
          '/admin/members',
        );
      } else expect(screen.queryByRole('link', { name: 'Manage members' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
      await waitFor(() => expect(screen.getByLabelText('current page').textContent).toBe('/home'));
      expect(
        fetch.mock.calls.some(
          ([path, options]) => path === '/api/auth/logout' && options.method === 'POST',
        ),
      ).toBe(true);
    },
  );
  it('shows an empty member search state while keeping account creation available', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond([])));
    render(
      <MemoryRouter>
        <AdminMembers />
      </MemoryRouter>,
    );
    await screen.findByText('No members found. Try another search.');
    expect(screen.getByRole('button', { name: 'Create account' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Members table' }).tabIndex).toBe(0);
  });
});
