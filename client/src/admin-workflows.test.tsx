// @vitest-environment jsdom
import { SessionProvider } from './session';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation, Link } from 'react-router-dom';
import { AdminProductForm } from './AdminProductForm';
import { AdminProducts, AdminMembers } from './pages/Admin';
import { NotificationProvider } from './notifications';
const OriginalURL = URL;
const response = (data: unknown, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => data,
});
function Probe() {
  return <output aria-label="route">{useLocation().pathname}</output>;
}
function show() {
  render(
    <MemoryRouter>
      <NotificationProvider>
        <AdminProductForm
          brands={[{ id: 'b', name: 'Brand' }]}
          types={[{ id: 't', name: 'Category' }]}
          refreshLookups={() => {}}
        />
        <Link to="/admin/products">Product list</Link>
        <Probe />
      </NotificationProvider>
    </MemoryRouter>,
  );
}
function fill() {
  fireEvent.change(screen.getByRole('textbox', { name: /^Product name/ }), {
    target: { value: 'Tote bag' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: /^Price/ }), {
    target: { value: '199.50' },
  });
  fireEvent.change(screen.getByRole('combobox', { name: /^Brand/ }), { target: { value: 'b' } });
  fireEvent.change(screen.getByRole('combobox', { name: /^Category/ }), { target: { value: 't' } });
}
beforeEach(() =>
  vi.stubGlobal(
    'URL',
    class extends OriginalURL {
      static createObjectURL() {
        return 'blob:photo';
      }
      static revokeObjectURL() {}
    },
  ),
);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it('validates required fields before making a request', () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Save product' }));
  expect(fetch).not.toHaveBeenCalled();
  expect(screen.getByText('Enter a product name.')).toBeTruthy();
  expect(screen.getByText('Choose or add a brand.')).toBeTruthy();
});
it('creates the product and uploads the photo with a single save', async () => {
  const fetch = vi.fn().mockResolvedValue(response({ id: 'saved' }));
  vi.stubGlobal('fetch', fetch);
  show();
  fill();
  fireEvent.change(screen.getByLabelText('Choose or replace photo'), {
    target: { files: [new File(['photo'], 'photo.png', { type: 'image/png' })] },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save product' }));
  await waitFor(() => expect(screen.getByLabelText('route').textContent).toBe('/admin/products'));
  expect(fetch.mock.calls.map(([p]) => p)).toEqual(['/api/products', '/api/products/saved/image']);
  expect(JSON.parse(fetch.mock.calls[0][1].body).price).toBe(199.5);
});
it('retries a failed photo upload on the saved product without duplicate creation', async () => {
  let uploads = 0;
  const fetch = vi.fn(async (path: string, _options?: RequestInit) =>
    path.endsWith('/image')
      ? response(
          ++uploads === 1 ? { message: 'Upload failed' } : { url: '/photo.webp' },
          uploads === 1 ? 503 : 200,
        )
      : response({ id: 'saved' }),
  );
  vi.stubGlobal('fetch', fetch);
  show();
  fill();
  fireEvent.change(screen.getByLabelText('Choose or replace photo'), {
    target: { files: [new File(['photo'], 'photo.png', { type: 'image/png' })] },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save product' }));
  await screen.findByRole('button', { name: 'Retry save & photo' });
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Retry save & photo' }).hasAttribute('disabled'),
    ).toBe(false),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Retry save & photo' }));
  await waitFor(() => expect(screen.getByLabelText('route').textContent).toBe('/admin/products'));
  expect(fetch.mock.calls.filter(([p]) => p === '/api/products')).toHaveLength(1);
  expect(
    fetch.mock.calls.some(([p, o]) => p === '/api/products/saved' && o?.method === 'PUT'),
  ).toBe(true);
  expect(uploads).toBe(2);
});
it('creates and selects a brand without leaving the product form', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(response({ id: 'new-brand', name: 'New brand' })),
  );
  show();
  fireEvent.change(screen.getByRole('combobox', { name: /^Brand/ }), {
    target: { value: '__new__' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: 'New brand' }), {
    target: { value: 'New brand' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add & select' }));
  await waitFor(() =>
    expect((screen.getByRole('combobox', { name: /^Brand/ }) as HTMLSelectElement).value).toBe(
      'new-brand',
    ),
  );
  expect(screen.queryByRole('textbox', { name: 'New brand' })).toBeNull();
});
it('retains the product search when changing pages', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(response({ items: [], total: 30, page: 1, pageSize: 12 }));
  vi.stubGlobal('fetch', fetch);
  render(
    <MemoryRouter initialEntries={['/admin/products?q=tote']}>
      <NotificationProvider>
        <AdminProducts />
      </NotificationProvider>
    </MemoryRouter>,
  );
  await screen.findByRole('button', { name: 'Next' });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() =>
    expect(fetch.mock.calls.some(([p]) => p === '/api/products?q=tote&page=2')).toBe(true),
  );
});

it('defaults new accounts to members and explains last-admin protection', async () => {
  const user = {
    id: 'admin',
    name: 'Admin',
    email: 'admin@example.test',
    role: 'admin',
    status: 'active',
    photoUrl: null,
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string) =>
      response(
        path === '/api/auth/me' ? user : path === '/api/admin/members' ? [user] : { quantity: 0 },
      ),
    ),
  );
  render(
    <MemoryRouter>
      <NotificationProvider>
        <SessionProvider>
          <AdminMembers />
        </SessionProvider>
      </NotificationProvider>
    </MemoryRouter>,
  );
  await screen.findByText('admin@example.test');
  expect((screen.getByRole('combobox', { name: 'Role' }) as HTMLSelectElement).value).toBe(
    'member',
  );
  expect(
    screen.getByRole('combobox', { name: 'Role admin@example.test' }).hasAttribute('disabled'),
  ).toBe(true);
  expect(
    screen.getByRole('combobox', { name: 'Status admin@example.test' }).hasAttribute('disabled'),
  ).toBe(true);
  expect(
    screen.getByText('Last active administrator — add another before changing access.'),
  ).toBeTruthy();
});

it('protects unsaved product edits when navigating away', async () => {
  vi.stubGlobal('fetch', vi.fn());
  show();
  fireEvent.change(screen.getByRole('textbox', { name: /^Product name/ }), {
    target: { value: 'Unsaved product' },
  });
  fireEvent.click(screen.getByRole('link', { name: 'Product list' }));
  await screen.findByRole('dialog', { name: 'Leave without saving?' });
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect((screen.getByRole('textbox', { name: /^Product name/ }) as HTMLInputElement).value).toBe(
    'Unsaved product',
  );
  fireEvent.click(screen.getByRole('link', { name: 'Product list' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Leave page' }));
  await waitFor(() => expect(screen.getByLabelText('route').textContent).toBe('/admin/products'));
});

it('opens account creation from the dashboard shortcut and creates a member', async () => {
  const user = {
    id: 'admin',
    name: 'Admin',
    email: 'admin@example.test',
    role: 'admin',
    status: 'active',
    photoUrl: null,
  };
  const fetch = vi.fn(async (path: string, options?: RequestInit) =>
    response(
      path === '/api/auth/me'
        ? user
        : path === '/api/admin/members' && options?.method === 'POST'
          ? { id: 'new-member' }
          : [],
    ),
  );
  vi.stubGlobal('fetch', fetch);
  render(
    <MemoryRouter initialEntries={['/admin/members#create-account']}>
      <NotificationProvider>
        <SessionProvider>
          <AdminMembers />
        </SessionProvider>
      </NotificationProvider>
    </MemoryRouter>,
  );
  await screen.findByRole('heading', { name: 'Create an account' });
  expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Name' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
    target: { value: 'New member' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), {
    target: { value: 'new@example.test' },
  });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'New-Password123' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Create account' }).closest('form')!);
  await waitFor(() =>
    expect(
      fetch.mock.calls.some(
        ([path, options]) => path === '/api/admin/members' && options?.method === 'POST',
      ),
    ).toBe(true),
  );
  const created = fetch.mock.calls.find(
    ([path, options]) => path === '/api/admin/members' && options?.method === 'POST',
  );
  expect(JSON.parse(created![1]!.body as string)).toEqual({
    name: 'New member',
    email: 'new@example.test',
    password: 'New-Password123',
    role: 'member',
  });
  await waitFor(() =>
    expect((screen.getByRole('textbox', { name: 'Name' }) as HTMLInputElement).value).toBe(''),
  );
});
