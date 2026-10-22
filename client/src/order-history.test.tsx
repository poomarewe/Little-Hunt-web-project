// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Orders } from './pages/Orders';
import { NotificationProvider } from './notifications';
const orders = [
  { id: 'older-order', confirmedAt: '2026-10-20T07:00:00Z', quantity: 2, total: '500' },
  { id: 'newer-order', confirmedAt: '2026-10-22T07:00:00Z', quantity: 1, total: '100' },
];
function show() {
  const fetch = vi.fn(async (path: string) => ({
    ok: true,
    status: 200,
    json: async () =>
      path === '/api/orders'
        ? orders
        : {
            id: 'newer-order',
            status: 'confirmed',
            quantity: 1,
            total: '100',
            items: [
              {
                productId: 'p1',
                name: 'Tote bag',
                imageUrl: '/photo.webp',
                quantity: 1,
                price: '100',
                subtotal: '100',
              },
            ],
          },
  }));
  vi.stubGlobal('fetch', fetch);
  render(
    <MemoryRouter>
      <NotificationProvider>
        <Orders />
      </NotificationProvider>
    </MemoryRouter>,
  );
  return fetch;
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it('sorts and searches order cards without changing the source data', async () => {
  show();
  await screen.findByText('Order #newer-or');
  expect(screen.getAllByRole('heading', { level: 2 })[0].textContent).toBe('Order #newer-or');
  fireEvent.change(screen.getByLabelText('Sort orders'), { target: { value: 'highest' } });
  expect(screen.getAllByRole('heading', { level: 2 })[0].textContent).toBe('Order #older-or');
  fireEvent.change(screen.getByLabelText('Search orders'), { target: { value: 'newer-order' } });
  expect(screen.queryByText('Order #older-or')).toBeNull();
  fireEvent.change(screen.getByLabelText('Search orders'), { target: { value: 'not found' } });
  expect(screen.getByText('No matching orders')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  expect(screen.getByText('Order #older-or')).toBeTruthy();
});
it('loads line items only when expanded and keeps the order details link', async () => {
  const fetch = show();
  const title = await screen.findByText('Order #newer-or');
  expect(fetch).toHaveBeenCalledTimes(1);
  const card = title.closest('details')!;
  card.open = true;
  fireEvent(card, new Event('toggle'));
  await screen.findByText('Tote bag');
  expect(screen.getByRole('img', { name: 'Tote bag' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'View order details' }).getAttribute('href')).toBe(
    '/orders/newer-order',
  );
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
});
