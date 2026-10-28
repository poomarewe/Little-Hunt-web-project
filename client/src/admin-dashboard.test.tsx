// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AdminWorkspace, AdminDashboard } from './pages/AdminDashboard';
import { NotificationProvider } from './notifications';

const sample = {
  days: 30,
  revenue: '59.85',
  orderCount: 2,
  itemsSold: 3,
  averageOrder: '29.93',
  allTimeRevenue: '239.40',
  productCount: 8,
  memberCount: 12,
  daily: [
    { date: '2026-10-27', revenue: '19.95', orders: 1 },
    { date: '2026-10-28', revenue: '39.90', orders: 1 },
  ],
  recentOrders: [
    {
      id: 'order-id',
      confirmedAt: '2026-10-28T00:00:00Z',
      quantity: 2,
      total: '39.90',
      memberName: 'Sample customer',
    },
  ],
  topProducts: [{ id: 'product-id', name: 'Little favorite', quantity: 3, revenue: '59.85' }],
};
function show() {
  render(
    <MemoryRouter initialEntries={['/admin']}>
      <NotificationProvider>
        <Routes>
          <Route path="/admin" element={<AdminWorkspace />}>
            <Route index element={<AdminDashboard />} />
            <Route path="members" element={<h1>Members destination</h1>} />
          </Route>
        </Routes>
      </NotificationProvider>
    </MemoryRouter>,
  );
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it('shows real sales, linked orders and products, and changes period', async () => {
  const fetch = vi.fn(async (_url: string) => ({
    ok: true,
    status: 200,
    json: async () => sample,
  }));
  vi.stubGlobal('fetch', fetch);
  show();
  await screen.findByText('Sample customer');
  expect(screen.getByRole('img', { name: /Daily sales revenue/ })).toBeTruthy();
  expect(screen.getByText('฿29.93')).toBeTruthy();
  expect(screen.getByRole('link', { name: /#order-id/ }).getAttribute('href')).toBe(
    '/orders/order-id',
  );
  expect(screen.getByRole('link', { name: 'Little favorite' }).getAttribute('href')).toBe(
    '/admin/products/product-id',
  );
  expect(screen.getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBe('page');
  fireEvent.click(screen.getByRole('button', { name: 'Last 7 days' }));
  await waitFor(() =>
    expect(fetch.mock.calls.some(([url]) => url === '/api/admin/dashboard?days=7')).toBe(true),
  );
  expect(screen.getByRole('button', { name: 'Last 7 days' }).getAttribute('aria-pressed')).toBe(
    'true',
  );
  fireEvent.click(screen.getByRole('link', { name: 'Create account' }));
  expect(await screen.findByRole('heading', { name: 'Members destination' })).toBeTruthy();
});
it('provides an honest empty state without a made-up chart', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string) => ({
      ok: true,
      status: 200,
      json: async () => ({
        ...sample,
        revenue: '0.00',
        orderCount: 0,
        itemsSold: 0,
        averageOrder: '0.00',
        recentOrders: [],
        topProducts: [],
      }),
    })),
  );
  show();
  await screen.findByText('No confirmed orders in this period.');
  expect(screen.getByText('Your next chapter starts here.')).toBeTruthy();
  expect(screen.queryByRole('img', { name: /Daily sales revenue/ })).toBeNull();
});
it('recovers from a failed dashboard request', async () => {
  let failed = true;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string) => ({
      ok: !failed,
      status: failed ? 403 : 200,
      json: async () => (failed ? { message: 'Unable to load sales.' } : sample),
    })),
  );
  show();
  await screen.findByRole('button', { name: 'Try again' });
  failed = false;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Sample customer')).toBeTruthy();
});
