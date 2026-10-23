// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CartPage } from './pages/Orders';
import { SessionProvider } from './session';
import { NotificationProvider } from './notifications';
const cart = {
  id: 'cart',
  quantity: 2,
  total: '200.00',
  items: [
    {
      productId: 'sample',
      name: 'Sample',
      price: '100',
      quantity: 2,
      subtotal: '200.00',
      imageUrl: null,
    },
  ],
};
const reply = (data: unknown, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => data,
});
function show() {
  render(
    <MemoryRouter>
      <NotificationProvider>
        <SessionProvider>
          <CartPage />
        </SessionProvider>
      </NotificationProvider>
    </MemoryRouter>,
  );
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
describe('optimistic cart', () => {
  it('changes quantities and totals before the server responds, then rolls back a failure', async () => {
    let finish: (value: unknown) => void = () => {};
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((path: string, options?: RequestInit) => {
        if (options?.method === 'PATCH')
          return new Promise((resolve) => {
            finish = resolve;
          });
        if (path === '/api/auth/me')
          return Promise.resolve(reply({ id: 'member', name: 'Member', role: 'member' }));
        return Promise.resolve(reply(cart));
      }),
    );
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Increase quantity Sample' }));
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Place order' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getAllByText('฿300.00')).toHaveLength(3);
    const summaryToggle = screen.getByRole('button', { name: /Total.*Order summary/ });
    expect(summaryToggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(summaryToggle);
    expect(summaryToggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.queryByText('Loading…')).toBeNull();
    await act(async () => finish(reply({ message: 'Save failed' }, 503)));
    await screen.findByText('Save failed');
    await waitFor(() => expect(screen.getByText('2')).toBeTruthy());
    expect(screen.getAllByText('฿200.00')).toHaveLength(3);
  });
  it('removes a row immediately and restores it if deletion fails', async () => {
    let finish: (value: unknown) => void = () => {};
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((path: string, options?: RequestInit) => {
        if (options?.method === 'DELETE')
          return new Promise((resolve) => {
            finish = resolve;
          });
        if (path === '/api/auth/me')
          return Promise.resolve(reply({ id: 'member', name: 'Member', role: 'member' }));
        return Promise.resolve(reply(cart));
      }),
    );
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    expect(screen.getByText('Your cart is empty')).toBeTruthy();
    await act(async () => finish(reply({ message: 'Delete failed' }, 503)));
    await screen.findByText('Delete failed');
    expect(await screen.findByRole('button', { name: 'Remove' })).toBeTruthy();
  });
});
