import { AdminProductForm } from '../AdminProductForm';
import { useConfirmation } from '../confirmation';
import { Icon } from '../design';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams, useLocation } from 'react-router-dom';
import { api, json, money, useAction, useResource } from '../api';
import { LoadState, Notice, ProductImage } from '../components';
import type { Product, ProductList, Lookup, Member, Order } from '../types';
import { useSession } from '../session';
import { OrderTable, HistoryCard } from './Orders';

export function AdminProducts() {
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const resource = useResource<ProductList>(`/products?${params}`);
  const [query, setQuery] = useState(params.get('q') || '');
  const activeQuery = params.get('q') || '';
  useEffect(() => setQuery(activeQuery), [activeQuery]);
  useEffect(() => {
    if (query.trim() === activeQuery) return;
    const timer = setTimeout(() => {
      const next = new URLSearchParams(params);
      query.trim() ? next.set('q', query.trim()) : next.delete('q');
      next.delete('page');
      setParams(next);
    }, 250);
    return () => clearTimeout(timer);
  }, [query, activeQuery, params, setParams]);
  function page(number: number) {
    const next = new URLSearchParams(params);
    next.set('page', String(number));
    setParams(next);
  }
  return (
    <section className="admin-page">
      <Notice
        success={location.state?.productSaved ? 'Product saved.' : ''}
        notificationId={location.key}
      />
      <div className="section-heading">
        <div>
          <p className="eyebrow">ADMIN / CATALOG</p>
          <h1>Manage products</h1>
        </div>
        <Link className="button" to="/admin/products/new">
          <Icon name="plus" /> Add product
        </Link>
      </div>
      <div className="admin-list-toolbar">
        <label>
          <Icon name="search" />
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search name, SKU or description"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <span>
          {resource.data
            ? `${resource.data.total} ${resource.data.total === 1 ? 'product' : 'products'}`
            : 'Loading…'}
        </span>
      </div>
      <div className="panel">
        <LoadState {...resource} retry={resource.refresh}>
          <div className="overflow-x-auto" role="region" aria-label="Products table" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Product</th>
                  <th>Brand / Category</th>
                  <th>Price</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {resource.data?.items.map((p) => (
                  <tr key={p.id}>
                    <td>{p.sku}</td>
                    <td>
                      <Link className="admin-product-name" to={`/admin/products/${p.id}`}>
                        <span className="admin-list-photo">
                          <ProductImage url={p.imageUrl} name={p.name} />
                        </span>
                        <strong>{p.name}</strong>
                      </Link>
                    </td>
                    <td>
                      {p.brandName} / {p.typeName}
                    </td>
                    <td>{money(p.price)}</td>
                    <td>
                      <Link to={`/admin/products/${p.id}`}>
                        Edit <Icon name="arrow" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {resource.data?.items.length === 0 && (
            <p className="empty">
              {activeQuery
                ? 'No matching products. Try another name or code.'
                : 'No products yet. Add your first product above.'}
            </p>
          )}
        </LoadState>
      </div>
      {resource.data && resource.data.total > 12 && (
        <div className="pagination">
          <button disabled={resource.data.page <= 1} onClick={() => page(resource.data!.page - 1)}>
            Previous
          </button>
          <span>Page {resource.data.page}</span>
          <button
            disabled={resource.data.page * 12 >= resource.data.total}
            onClick={() => page(resource.data!.page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
export function AdminProductEdit() {
  const { id } = useParams();
  const resource = useResource<Product>(id === 'new' ? null : `/products/${id}`),
    brands = useResource<Lookup[]>('/brands'),
    types = useResource<Lookup[]>('/product-types');
  return (
    <section className="admin-page">
      <h1>{id === 'new' ? 'Add product' : 'Edit product'}</h1>
      <LoadState
        loading={resource.loading || brands.loading || types.loading}
        error={resource.error || brands.error || types.error}
        retry={() => {
          resource.refresh();
          brands.refresh();
          types.refresh();
        }}
      >
        {(id === 'new' || resource.data) && (
          <AdminProductForm
            key={id}
            product={resource.data}
            brands={brands.data || []}
            types={types.data || []}
            refreshLookups={() => {
              brands.refresh();
              types.refresh();
            }}
          />
        )}
      </LoadState>
    </section>
  );
}

function MemberRow({
  member,
  onSaved,
  protectedAdmin = false,
}: {
  member: Member;
  onSaved: () => void;
  protectedAdmin?: boolean;
}) {
  const { confirm, confirmationDialog } = useConfirmation();
  const [role, setRole] = useState(member.role),
    [status, setStatus] = useState(member.status),
    action = useAction();
  const session = useSession();
  return (
    <tr>
      <td>
        {confirmationDialog}
        <div className="admin-member-identity">
          <span className="admin-member-avatar" aria-hidden="true">
            {member.name.trim().slice(0, 1).toUpperCase()}
          </span>
          <div>
            <strong>{member.name}</strong>
            <div className="small muted">{member.email}</div>
          </div>
        </div>
        {protectedAdmin && (
          <p className="admin-access-note">
            Last active administrator — add another before changing access.
          </p>
        )}
        <Notice {...action} />
      </td>
      <td>
        <select
          aria-label={`Role ${member.email}`}
          disabled={action.busy || protectedAdmin}
          value={role}
          onChange={(e) => setRole(e.target.value as Member['role'])}
        >
          <option value="member">Member</option>
          <option value="admin">Administrator</option>
        </select>
      </td>
      <td>
        <select
          aria-label={`Status ${member.email}`}
          disabled={action.busy || protectedAdmin}
          value={status}
          onChange={(e) => setStatus(e.target.value as Member['status'])}
        >
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </td>
      <td>
        <button
          className={status === 'suspended' && status !== member.status ? 'danger' : 'secondary'}
          disabled={
            protectedAdmin || action.busy || (role === member.role && status === member.status)
          }
          onClick={async () => {
            if (
              !(await confirm({
                title: 'Update member access?',
                message: `Change ${member.name} to ${role === 'admin' ? 'Administrator' : 'Member'} with ${status} status?`,
                detail: 'Changing roles or suspending the account ends its existing sessions.',
                confirmLabel: status === 'suspended' ? 'Save and suspend' : 'Save changes',
                danger: status === 'suspended' || (member.role === 'admin' && role !== 'admin'),
              }))
            )
              return;
            void action.run(async () => {
              await api(`/admin/members/${member.id}`, json('PATCH', { role, status }));
              if (member.id === session.user?.id) await session.refreshUser();
              onSaved();
            }, 'Saved.');
          }}
        >
          {action.busy ? 'Saving…' : 'Save changes'}
        </button>
      </td>
      <td>
        <Link to={`/admin/members/${member.id}/orders`}>
          Order history <Icon name="arrow" />
        </Link>
      </td>
    </tr>
  );
}
export function AdminMembers() {
  const location = useLocation();
  useEffect(() => {
    if (location.hash === '#create-account') {
      const form = document.getElementById('create-account');
      form?.scrollIntoView?.({ block: 'start' });
      form?.querySelector<HTMLInputElement>('input[name="name"]')?.focus({ preventScroll: true });
    }
  }, [location.hash]);
  const resource = useResource<Member[]>('/admin/members'),
    action = useAction();
  const { confirm, confirmationDialog } = useConfirmation();
  const [query, setQuery] = useState('');
  const members =
    resource.data?.filter((member) =>
      `${member.name} ${member.email}`.toLowerCase().includes(query.toLowerCase()),
    ) || [];
  return (
    <section className="admin-page admin-members-page">
      {confirmationDialog}
      <div className="page-title-row">
        <div>
          <h1>Manage members</h1>
          <p className="muted">Your people, their accounts, and a little care.</p>
        </div>
        <a className="button" href="#create-account">
          <Icon name="plus" />
          Create account
        </a>
      </div>
      <div className="admin-member-summary">
        <span>{resource.data?.length ?? '—'} accounts</span>
        <span>{resource.data?.filter((m) => m.status === 'active').length ?? '—'} active</span>
        <span>{resource.data?.filter((m) => m.role === 'admin').length ?? '—'} administrators</span>
      </div>
      <div className="panel">
        <label className="member-search">
          Search members
          <input
            placeholder="Name or email"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <LoadState {...resource} retry={resource.refresh}>
          <div className="overflow-x-auto" role="region" aria-label="Members table" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th />
                  <th />
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <MemberRow
                    key={`${m.id}-${m.role}-${m.status}`}
                    member={m}
                    protectedAdmin={
                      m.role === 'admin' &&
                      m.status === 'active' &&
                      resource.data?.filter((x) => x.role === 'admin' && x.status === 'active')
                        .length === 1
                    }
                    onSaved={resource.refresh}
                  />
                ))}
              </tbody>
            </table>
          </div>
          {members.length === 0 && <p className="empty">No members found. Try another search.</p>}
        </LoadState>
      </div>
      <form
        id="create-account"
        className="panel admin-create"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const body = Object.fromEntries(new FormData(form));
          if (
            body.role === 'admin' &&
            !(await confirm({
              title: 'Create administrator?',
              message: 'This account will be able to manage products, accounts and member access.',
              confirmLabel: 'Create administrator',
            }))
          )
            return;
          void action.run(async () => {
            await api('/admin/members', json('POST', body));
            form.reset();
            resource.refresh();
          }, 'Account created.');
        }}
      >
        <p className="eyebrow">A NEW FACE AT LITTLE HAUNT</p>
        <h2>Create an account</h2>
        <p className="form-section-note">
          New accounts are members by default. Choose Administrator only for trusted store managers.
        </p>
        <Notice {...action} />
        <fieldset disabled={action.busy} className="admin-editor-fields">
          <div className="grid grid-cols-2 gap-x-[20px] gap-y-0 max-[700px]:grid-cols-1">
            <label>
              Name
              <input name="name" required maxLength={100} />
            </label>
            <label>
              Email
              <input name="email" type="email" required maxLength={254} />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required
              />
            </label>
            <label>
              Role
              <select name="role" defaultValue="member">
                <option value="member">Member — shopping access</option>
                <option value="admin">Administrator — manage store & accounts</option>
              </select>
            </label>
          </div>
        </fieldset>
        <button disabled={action.busy}>{action.busy ? 'Creating…' : 'Create account'}</button>
      </form>
    </section>
  );
}
export function MemberOrders() {
  const { id } = useParams(),
    resource = useResource<Order[]>(`/admin/members/${id}/orders`);
  return (
    <section className="admin-page">
      <h1>Member order history</h1>
      <p className="muted small">Member {id}</p>
      <div className="panel">
        <LoadState {...resource} retry={resource.refresh}>
          <div className="history-list">
            {resource.data?.length ? (
              resource.data.map((order) => <HistoryCard key={order.id} order={order} />)
            ) : (
              <OrderTable orders={[]} />
            )}
          </div>
        </LoadState>
      </div>
    </section>
  );
}
