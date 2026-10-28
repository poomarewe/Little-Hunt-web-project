// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { BottomNavigation, SiteHeader } from './Navigation';
import CatalogSearch from './CatalogSearch';

Element.prototype.scrollIntoView = vi.fn();
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function LocationProbe() {
  const location = useLocation();
  return (
    <output aria-label="route">
      {location.pathname}
      {location.search}
      {location.hash}
    </output>
  );
}
describe('icon navigation', () => {
  it('directs guests to login for cart, account and history', () => {
    render(
      <MemoryRouter initialEntries={['/home']}>
        <BottomNavigation />
      </MemoryRouter>,
    );
    for (const label of ['Open cart', 'Account', 'Orders'])
      expect(screen.getByRole('link', { name: label }).getAttribute('href')).toBe('/login');
    expect(screen.getByRole('link', { name: 'Home' }).getAttribute('aria-current')).toBe('page');
  });
  it('shows the member quantity badge and opens the cart', () => {
    render(
      <MemoryRouter initialEntries={['/home']}>
        <BottomNavigation role="member" cartCount={7} />
        <LocationProbe />
      </MemoryRouter>,
    );
    expect(screen.getByText('7')).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: 'Open cart 7 items' }));
    expect(screen.getByLabelText('route').textContent).toBe('/cart');
    expect(
      screen.getByRole('link', { name: 'Open cart 7 items' }).getAttribute('aria-current'),
    ).toBe('page');
  });
  it('gives admins an add-product action instead of the cart', () => {
    render(
      <MemoryRouter>
        <BottomNavigation role="admin" cartCount={5} />
        <LocationProbe />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('link', { name: 'Add product' }));
    expect(screen.getByLabelText('route').textContent).toBe('/admin/products/new');
    expect(screen.queryByText('5')).toBeNull();
  });
  it('opens search and focuses its input, including from another page', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true })),
    );
    render(
      <MemoryRouter initialEntries={['/profile']}>
        <BottomNavigation role="member" />
        <CatalogSearch query="" onQuery={() => {}} onSearch={() => {}} />
        <LocationProbe />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('link', { name: 'Search' }));
    expect(screen.getByLabelText('route').textContent).toBe('/home#search');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('searchbox')));
    expect(screen.getByRole('link', { name: 'Search' }).getAttribute('aria-current')).toBe('page');
  });
  it('provides labeled sidebar destinations and highlights search separately from home', () => {
    render(
      <MemoryRouter initialEntries={['/home#search']}>
        <SiteHeader user={null} cartCount={0} busy={false} onLogout={() => {}} />
      </MemoryRouter>,
    );
    const navigation = within(screen.getByRole('navigation', { name: 'Main navigation' }));
    const search = navigation.getByRole('link', { name: 'Search' });
    expect(search.getAttribute('aria-current')).toBe('page');
    expect(search.getAttribute('title')).toBe('Search');
    expect(search.querySelector('.rail-label')?.textContent).toBe('Search');
    expect(search.querySelector('.rail-label')?.getAttribute('aria-hidden')).toBe('true');
    expect(
      navigation.getByRole('link', { name: 'Shop all' }).getAttribute('aria-current'),
    ).toBeNull();
    expect(navigation.getByRole('link', { name: 'Cart' }).getAttribute('href')).toBe('/login');
  });
  it('shows admin tools without a sidebar sign-out action', () => {
    const logout = vi.fn();
    render(
      <MemoryRouter initialEntries={['/admin/products/new']}>
        <SiteHeader
          user={{
            id: 'admin',
            name: 'Admin',
            email: 'admin@example.test',
            role: 'admin',
            status: 'active',
            photoUrl: null,
          }}
          cartCount={0}
          busy={false}
          onLogout={logout}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Manage store' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(screen.getByRole('link', { name: 'Manage store' }).getAttribute('href')).toBe('/admin');
    expect(screen.queryByRole('link', { name: 'Manage members' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Cart' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
    expect(logout).not.toHaveBeenCalled();
  });
  it.each([
    '/products/sample',
    '/cart',
    '/orders',
    '/profile',
    '/admin/products',
    '/login',
    '/register',
  ])('uses the shared search header on %s and opens matching catalog results', (page) => {
    render(
      <MemoryRouter initialEntries={[page]}>
        <SiteHeader user={null} cartCount={0} busy={false} onLogout={() => {}} />
        <LocationProbe />
      </MemoryRouter>,
    );
    const input = screen.getByRole('searchbox');
    expect(screen.getByRole('banner').contains(input)).toBe(true);
    expect(screen.getAllByRole('searchbox')).toHaveLength(1);
    fireEvent.change(input, { target: { value: '  tote bag  ' } });
    fireEvent.submit(screen.getByRole('search'));
    expect(screen.getByLabelText('route').textContent).toBe('/home?q=tote%20bag');
  });
  it('keeps one working desktop search form in the header', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true })),
    );
    const search = vi.fn();
    render(
      <MemoryRouter initialEntries={['/home']}>
        <SiteHeader user={null} cartCount={0} busy={false} onLogout={() => {}} />
        <CatalogSearch query="shirt" onQuery={() => {}} onSearch={search} />
      </MemoryRouter>,
    );
    const form = screen.getByRole('search');
    const header = screen.getByRole('banner');
    expect(header.contains(form)).toBe(true);
    expect(header.children[1].contains(form)).toBe(true);
    expect(screen.getAllByRole('searchbox')).toHaveLength(1);
    fireEvent.submit(form);
    expect(search).toHaveBeenCalledOnce();
  });
});

it.each([
  ['/products/item', '/home', 'Back to products'],
  ['/orders/order', '/orders', 'Back to order history'],
  ['/admin/products/new', '/admin/products', 'Back to manage products'],
  ['/admin/products/item', '/admin/products', 'Back to manage products'],
  ['/admin/members/member/orders', '/admin/members', 'Back to manage members'],
  ['/profile', '/home', 'Back to shop'],
  ['/cart', '/home', 'Back to shop'],
])('puts the back arrow before search on %s', (page, destination, label) => {
  render(
    <MemoryRouter initialEntries={[page]}>
      <SiteHeader user={null} cartCount={0} busy={false} onLogout={() => {}} />
      <LocationProbe />
    </MemoryRouter>,
  );
  const header = screen.getByRole('banner');
  const back = within(header).getByRole('link', { name: label });
  expect(back.getAttribute('href')).toBe(destination);
  expect(back.textContent).toBe('');
  expect(back.nextElementSibling?.contains(screen.getByRole('searchbox'))).toBe(true);
  fireEvent.click(back);
  expect(screen.getByLabelText('route').textContent).toBe(destination);
});
it.each(['/home', '/login', '/register'])('does not add a header back arrow on %s', (page) => {
  render(
    <MemoryRouter initialEntries={[page]}>
      <SiteHeader user={null} cartCount={0} busy={false} onLogout={() => {}} />
    </MemoryRouter>,
  );
  expect(screen.getByRole('banner').querySelector('.header-back')).toBeNull();
});
