import { Icon } from '../design';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, json, money, useAction, useResource } from '../api';
import { LoadState, Notice } from '../components';
import type { Product, ProductList, Lookup, Member, Order } from '../types';
import { useSession } from '../session';
import { OrderTable } from './Orders';

export function AdminProducts() {
  const [params, setParams] = useSearchParams();
  const resource = useResource<ProductList>(`/products?${params}`);
  return (
    <section className="content secondary-page">
      <div className="section-heading">
        <div>
          <p className="eyebrow">ADMIN / CATALOG</p>
          <h1>Manage products</h1>
        </div>
        <Link className="button" to="/admin/products/new">
          <Icon name="plus" /> Add product
        </Link>
      </div>
      <div className="admin-tabs">
        <Link className="active" to="/admin/products">
          Product
        </Link>
        <Link to="/admin/members">Member</Link>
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
                    <td>{p.name}</td>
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
          {resource.data?.items.length === 0 && <p className="empty">No products yet.</p>}
        </LoadState>
      </div>
      {resource.data && resource.data.total > 12 && (
        <div className="pagination">
          <button
            disabled={resource.data.page <= 1}
            onClick={() => setParams({ page: String(resource.data!.page - 1) })}
          >
            Previous
          </button>
          <span>Page {resource.data.page}</span>
          <button
            disabled={resource.data.page * 12 >= resource.data.total}
            onClick={() => setParams({ page: String(resource.data!.page + 1) })}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
function ProductForm({
  product,
  brands,
  types,
  refreshLookups,
}: {
  product?: Product;
  brands: Lookup[];
  types: Lookup[];
  refreshLookups: () => void;
}) {
  const action = useAction(),
    image = useAction(),
    lookupAction = useAction(),
    navigate = useNavigate();
  const [lookup, setLookup] = useState('brands');
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form);
    void action.run(async () => {
      const saved = await api<Product>(
        product ? `/products/${product.id}` : '/products',
        json(product ? 'PUT' : 'POST', { ...body, price: Number(body.price) }),
      );
      if (!product) navigate(`/admin/products/${saved.id}`, { replace: true });
    }, 'Product saved.');
  }
  return (
    <div className="admin-product-layout">
      <form className="panel" onSubmit={save}>
        <Notice {...action} />
        <h2>Product information</h2>
        <div className="grid grid-cols-2 gap-x-[20px] gap-y-0 max-[700px]:grid-cols-1">
          <label>
            SKU
            <input name="sku" required maxLength={40} defaultValue={product?.sku} />
          </label>
          <label>
            Product name
            <input name="name" required maxLength={150} defaultValue={product?.name} />
          </label>
          <label>
            Price (THB)
            <input
              name="price"
              required
              type="number"
              min="0"
              max="9999999999.99"
              step="0.01"
              defaultValue={product?.price}
            />
          </label>
          <label>
            Brand
            <select name="brandId" required defaultValue={product?.brandId || brands[0]?.id}>
              <option value="" disabled>
                Choose a brand
              </option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Category
            <select name="typeId" required defaultValue={product?.typeId || types[0]?.id}>
              <option value="" disabled>
                Choose a category
              </option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Description
          <textarea
            name="description"
            rows={5}
            maxLength={3000}
            defaultValue={product?.description}
          />
        </label>
        <button disabled={action.busy}>Save product</button>
      </form>
      <aside className="grid content-start gap-[22px]">
        <div className="panel">
          <h2>Product image</h2>
          {product ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const data = new FormData(form);
                void image.run(async () => {
                  await api(`/products/${product.id}/image`, { method: 'POST', body: data });
                  form.reset();
                  navigate(0);
                }, 'Photo updated.');
              }}
            >
              {product.imageUrl && (
                <img className="upload-preview" src={product.imageUrl} alt={product.name} />
              )}
              <Notice {...image} />
              <label>
                JPEG / PNG / WebP up to 5 MB
                <input name="file" type="file" accept="image/jpeg,image/png,image/webp" required />
              </label>
              <button className="secondary" disabled={image.busy}>
                Upload / Replace image
              </button>
            </form>
          ) : (
            <p className="muted">Save the product before adding an image.</p>
          )}
        </div>
        <form
          className="panel"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const name = new FormData(form).get('name');
            void lookupAction.run(async () => {
              await api(`/${lookup}`, json('POST', { name }));
              form.reset();
              refreshLookups();
            }, 'Item added.');
          }}
        >
          <h2>Add a brand or category</h2>
          <Notice {...lookupAction} />
          <label>
            items
            <select value={lookup} onChange={(e) => setLookup(e.target.value)}>
              <option value="brands">Brand</option>
              <option value="product-types">Category</option>
            </select>
          </label>
          <label>
            Name
            <input name="name" required maxLength={100} />
          </label>
          <button className="secondary" disabled={lookupAction.busy}>
            Add item
          </button>
        </form>
      </aside>
    </div>
  );
}
export function AdminProductEdit() {
  const { id } = useParams();
  const resource = useResource<Product>(id === 'new' ? null : `/products/${id}`),
    brands = useResource<Lookup[]>('/brands'),
    types = useResource<Lookup[]>('/product-types');
  return (
    <section className="content secondary-page">
      <Link className="back-link" to="/admin/products">
        ← Manage products
      </Link>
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
          <ProductForm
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

function MemberRow({ member, onSaved }: { member: Member; onSaved: () => void }) {
  const [role, setRole] = useState(member.role),
    [status, setStatus] = useState(member.status),
    action = useAction();
  const session = useSession();
  return (
    <tr>
      <td>
        <strong>{member.name}</strong>
        <div className="small muted">{member.email}</div>
        <Notice {...action} />
      </td>
      <td>
        <select
          aria-label={`Role ${member.email}`}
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
          disabled={action.busy || (role === member.role && status === member.status)}
          onClick={() => {
            if (!window.confirm('Save changes to this member’s role or status?')) return;
            void action.run(async () => {
              await api(`/admin/members/${member.id}`, json('PATCH', { role, status }));
              if (member.id === session.user?.id) await session.refreshUser();
              onSaved();
            }, 'Saved.');
          }}
        >
          Save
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
  const resource = useResource<Member[]>('/admin/members'),
    action = useAction();
  const [query, setQuery] = useState('');
  const members =
    resource.data?.filter((member) =>
      `${member.name} ${member.email}`.toLowerCase().includes(query.toLowerCase()),
    ) || [];
  return (
    <section className="content secondary-page">
      <p className="eyebrow">ADMIN / MEMBERS</p>
      <h1>Manage members</h1>
      <div className="admin-tabs">
        <Link to="/admin/products">Product</Link>
        <Link className="active" to="/admin/members">
          Member
        </Link>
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
        className="panel admin-create"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const body = Object.fromEntries(new FormData(form));
          void action.run(async () => {
            await api('/admin/members', json('POST', body));
            form.reset();
            resource.refresh();
          }, 'Account created.');
        }}
      >
        <h2>Add an administrator or member</h2>
        <Notice {...action} />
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
            <select name="role" defaultValue="admin">
              <option value="admin">Administrator</option>
              <option value="member">Member</option>
            </select>
          </label>
        </div>
        <button disabled={action.busy}>Create account</button>
      </form>
    </section>
  );
}
export function MemberOrders() {
  const { id } = useParams(),
    resource = useResource<Order[]>(`/admin/members/${id}/orders`);
  return (
    <section className="content secondary-page">
      <Link className="back-link" to="/admin/members">
        ← Manage members
      </Link>
      <h1>Member order history</h1>
      <p className="muted small">Member {id}</p>
      <div className="panel">
        <LoadState {...resource} retry={resource.refresh}>
          <OrderTable orders={resource.data || []} />
        </LoadState>
      </div>
    </section>
  );
}
