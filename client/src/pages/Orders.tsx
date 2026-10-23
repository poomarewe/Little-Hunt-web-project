import { useConfirmation } from '../confirmation';
import { Icon } from '../design';
import { useRef, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import type { Cart, Order } from '../types';
import { api, json, money, date, useAction, useResource } from '../api';
import { LoadState, Notice, ProductImage } from '../components';
import { useSession } from '../session';

export function CartPage() {
  const session = useSession();
  const serverResource = useResource<Cart>(session.cartSyncing ? null : '/cart');
  const displayedCart = session.cartSyncing
    ? session.cartSnapshot
    : serverResource.data || session.cartSnapshot;
  const resource = {
      ...serverResource,
      data: displayedCart,
      loading: serverResource.loading && !displayedCart,
    },
    action = useAction(),
    checkout = useAction(),
    navigate = useNavigate();
  const { confirm, confirmationDialog } = useConfirmation();
  const pendingMutation = useRef(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  function mutate(work: () => Promise<unknown>, change: (cart: Cart) => Cart) {
    if (pendingMutation.current || checkout.busy || session.cartSyncing || !resource.data) return;
    pendingMutation.current = true;
    const before = resource.data;
    const next = change(before);
    const delta = next.quantity - before.quantity;
    resource.setData(next);
    session.adjustCartCount(delta);
    void action
      .run(async () => {
        try {
          const result = await work();
          if (result && typeof result === 'object' && 'items' in result)
            resource.setData(result as Cart);
          resource.refresh();
          void session.refreshCart();
        } catch (error) {
          resource.setData(before);
          session.adjustCartCount(-delta);
          resource.refresh();
          throw error;
        }
      })
      .finally(() => {
        pendingMutation.current = false;
      });
  }
  function updateItem(cart: Cart, productId: string, quantity: number): Cart {
    const items = cart.items.flatMap((item) =>
      item.productId !== productId
        ? [item]
        : quantity > 0
          ? [{ ...item, quantity, subtotal: (Number(item.price) * quantity).toFixed(2) }]
          : [],
    );
    return {
      ...cart,
      items,
      quantity: items.reduce((sum, item) => sum + item.quantity, 0),
      total: items.reduce((sum, item) => sum + Number(item.subtotal), 0).toFixed(2),
    };
  }
  const clearCart = async () => {
    if (
      await confirm({
        title: 'Clear your cart?',
        message: 'All items will be removed from your cart. You can add them again anytime.',
        confirmLabel: 'Clear cart',
        danger: true,
      })
    )
      mutate(
        () => api('/cart', json('DELETE')),
        (cart) => ({ ...cart, items: [], quantity: 0, total: '0.00' }),
      );
  };
  return (
    <section className="content secondary-page cart-page">
      {confirmationDialog}
      <p className="eyebrow">A FEW GOOD FINDS</p>
      <div className="page-title-row">
        <h1>Shopping cart</h1>
        {!!resource.data?.items.length && (
          <button
            className="cart-clear-mobile"
            disabled={action.busy || checkout.busy || session.cartSyncing}
            onClick={clearCart}
          >
            Clear All
          </button>
        )}
      </div>
      <Notice {...action} />
      <Notice {...checkout} />
      <LoadState {...resource} retry={resource.refresh}>
        {resource.data && (
          <>
            {resource.data.items.length === 0 ? (
              <div className="panel empty">
                <Icon name="bag" />
                <h2>Your cart is empty</h2>
                <p className="muted">Find something you love.</p>
                <Link className="button" to="/home">
                  Shop all
                </Link>
              </div>
            ) : (
              <div className="cart-layout">
                <div className="panel cart-lines">
                  {resource.data.items.map((item) => (
                    <div className="cart-line" key={item.productId}>
                      <div className="cart-image">
                        <ProductImage url={item.imageUrl} name={item.name} />
                      </div>
                      <div>
                        <Link to={`/products/${item.productId}`}>
                          <strong>{item.name}</strong>
                        </Link>
                        <p className="muted small">{money(item.price)} / item</p>
                        <div className="quantity">
                          <button
                            aria-label={`Decrease quantity ${item.name}`}
                            disabled={
                              action.busy ||
                              checkout.busy ||
                              session.cartSyncing ||
                              item.quantity <= 1
                            }
                            onClick={() =>
                              mutate(
                                () =>
                                  api(
                                    `/cart/items/${item.productId}`,
                                    json('PATCH', { quantity: item.quantity - 1 }),
                                  ),
                                (cart) => updateItem(cart, item.productId, item.quantity - 1),
                              )
                            }
                          >
                            −
                          </button>
                          <span>{item.quantity}</span>
                          <button
                            aria-label={`Increase quantity ${item.name}`}
                            disabled={
                              action.busy ||
                              checkout.busy ||
                              session.cartSyncing ||
                              item.quantity >= 999
                            }
                            onClick={() =>
                              mutate(
                                () =>
                                  api(
                                    `/cart/items/${item.productId}`,
                                    json('PATCH', { quantity: item.quantity + 1 }),
                                  ),
                                (cart) => updateItem(cart, item.productId, item.quantity + 1),
                              )
                            }
                          >
                            +
                          </button>
                        </div>
                      </div>
                      <div className="line-total">
                        <strong>{money(item.subtotal)}</strong>
                        <button
                          className="text-button danger"
                          disabled={action.busy || checkout.busy || session.cartSyncing}
                          onClick={() =>
                            mutate(
                              () => api(`/cart/items/${item.productId}`, json('DELETE')),
                              (cart) => updateItem(cart, item.productId, 0),
                            )
                          }
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                  <section className="danger-zone" aria-label="Cart danger zone">
                    <div className="danger-zone-copy">
                      <h3>Clear your cart</h3>
                      <p>Remove every item from your cart. You can add them again anytime.</p>
                    </div>
                    <button
                      className="danger"
                      disabled={action.busy || checkout.busy || session.cartSyncing}
                      onClick={clearCart}
                    >
                      Clear cart
                    </button>
                  </section>
                </div>
                <aside className={`panel summary${summaryOpen ? ' summary-open' : ''}`}>
                  <h2>Order summary</h2>
                  <button
                    type="button"
                    className="mobile-summary-toggle"
                    aria-expanded={summaryOpen}
                    aria-controls="cart-summary-details"
                    onClick={() => setSummaryOpen(!summaryOpen)}
                  >
                    <span>
                      Total <span aria-hidden="true">{summaryOpen ? '−' : '+'}</span>
                    </span>
                    <strong>{money(resource.data.total)}</strong>
                    <span className="sr-only">Order summary</span>
                  </button>
                  <div id="cart-summary-details" className="cart-summary-details">
                    <p className="summary-row">
                      <span>{resource.data.quantity} items</span>
                      <strong>{money(resource.data.total)}</strong>
                    </p>
                    <p className="muted small">
                      Confirm to place your order. No online payment will be collected.
                    </p>
                  </div>
                  <button
                    disabled={
                      action.busy || checkout.busy || session.cartSyncing || !resource.data.id
                    }
                    onClick={async () => {
                      const cart = resource.data!;
                      if (
                        !(await confirm({
                          title: 'Place your order?',
                          message: 'Confirmed orders cannot be edited or deleted.',
                          detail: `${cart.quantity} items · Total ${money(cart.total)}. No online payment will be collected.`,
                          confirmLabel: 'Confirm order',
                        }))
                      )
                        return;
                      void checkout.run(async () => {
                        const order = await api<Cart>(
                          '/cart/confirm',
                          json('POST', { cartId: cart.id }),
                        );
                        void session.refreshCart();
                        navigate(`/orders/${order.id}`);
                      });
                    }}
                  >
                    {checkout.busy ? 'Confirming your order…' : 'Place order'}
                  </button>
                </aside>
              </div>
            )}
          </>
        )}
      </LoadState>
    </section>
  );
}
export function OrderTable({ orders }: { orders: Order[] }) {
  return orders.length ? (
    <div className="overflow-x-auto" role="region" aria-label="Order history table" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th>Order</th>
            <th>Confirmed on</th>
            <th>Quantity</th>
            <th>Total</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id}>
              <td>#{order.id.slice(0, 8)}</td>
              <td>{date(order.confirmedAt)}</td>
              <td>{order.quantity}</td>
              <td>{money(order.total)}</td>
              <td>
                <Link to={`/orders/${order.id}`}>
                  View details <Icon name="arrow" />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <div className="empty">
      <Icon name="orders" />
      <h2>No confirmed orders yet.</h2>
      <p className="muted">Your next favorite find is waiting.</p>
      <Link className="button secondary" to="/home">
        Explore products <Icon name="arrow" />
      </Link>
    </div>
  );
}
function ExpandedOrder({ id }: { id: string }) {
  const resource = useResource<Cart>(`/orders/${id}`);
  return (
    <LoadState {...resource} retry={resource.refresh}>
      {resource.data && (
        <div className="history-items">
          {resource.data.items.map((item) => (
            <article className="history-item" key={item.productId}>
              <Link className="history-item-photo" to={`/products/${item.productId}`}>
                <ProductImage url={item.imageUrl} name={item.name} />
              </Link>
              <div className="history-item-copy">
                <Link to={`/products/${item.productId}`}>{item.name}</Link>
                <p>Price at purchase {money(item.price)}</p>
              </div>
              <span className="history-item-quantity">
                {money(item.price)} × {item.quantity}
              </span>
              <strong>{money(item.subtotal)}</strong>
            </article>
          ))}
          <div className="history-order-foot">
            <p>Confirmed orders cannot be edited or deleted.</p>
            <Link to={`/orders/${id}`}>
              View order details <Icon name="arrow" />
            </Link>
          </div>
        </div>
      )}
    </LoadState>
  );
}
export function HistoryCard({ order }: { order: Order }) {
  const [opened, setOpened] = useState(false);
  const [loaded, setLoaded] = useState(false);
  return (
    <details
      className="history-card"
      open={opened}
      onToggle={(e) => {
        const open = e.currentTarget.open;
        setOpened(open);
        if (open) setLoaded(true);
      }}
    >
      <summary>
        <div className="history-order-copy">
          <div className="history-order-heading">
            <h2>Order #{order.id.slice(0, 8)}</h2>
            <time dateTime={order.confirmedAt}>{date(order.confirmedAt)}</time>
          </div>
          <div className="history-order-meta">
            <span className="count-pill">
              <Icon name="check" />
              Confirmed
            </span>
            <span>
              {order.quantity} {order.quantity === 1 ? 'item' : 'items'}
            </span>
          </div>
        </div>
        <div className="history-order-total">
          <span>Total</span>
          <strong>{money(order.total)}</strong>
        </div>
        <Icon name="chevron" />
      </summary>
      {loaded && <ExpandedOrder id={order.id} />}
    </details>
  );
}
export function Orders() {
  const resource = useResource<Order[]>('/orders');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('newest');
  const orders = (resource.data || [])
    .filter((order) =>
      `${order.id} ${date(order.confirmedAt)}`.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .slice()
    .sort((a, b) =>
      sort === 'highest'
        ? Number(b.total) - Number(a.total)
        : sort === 'lowest'
          ? Number(a.total) - Number(b.total)
          : sort === 'oldest'
            ? Date.parse(a.confirmedAt) - Date.parse(b.confirmedAt)
            : Date.parse(b.confirmedAt) - Date.parse(a.confirmedAt),
    );
  return (
    <section className="content secondary-page history-page">
      <p className="eyebrow">YOUR COLLECTION OF FINDS</p>
      <div className="history-toolbar">
        <h1>Order history</h1>
        <div className="history-controls">
          <label className="history-search">
            <Icon name="search" />
            <input
              type="search"
              aria-label="Search orders"
              placeholder="Search order number or date"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <select aria-label="Sort orders" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="highest">Highest total</option>
            <option value="lowest">Lowest total</option>
          </select>
        </div>
      </div>
      <LoadState {...resource} retry={resource.refresh}>
        {resource.data &&
          (resource.data.length === 0 ? (
            <OrderTable orders={[]} />
          ) : (
            <>
              <p className="history-result" aria-live="polite">
                {orders.length} {orders.length === 1 ? 'order' : 'orders'}
              </p>
              <div className="history-list">
                {orders.map((order) => (
                  <HistoryCard key={order.id} order={order} />
                ))}
              </div>
              {orders.length === 0 && (
                <div className="empty">
                  <Icon name="search" />
                  <h2>No matching orders</h2>
                  <p className="muted">Try another order number or date.</p>
                  <button className="secondary" onClick={() => setQuery('')}>
                    Clear search
                  </button>
                </div>
              )}
            </>
          ))}
      </LoadState>
    </section>
  );
}
export function OrderDetail() {
  const { id } = useParams(),
    resource = useResource<Cart>(`/orders/${id}`);
  return (
    <section className="content secondary-page">
      <h1>Order details</h1>
      <LoadState {...resource} retry={resource.refresh}>
        {resource.data && (
          <div className="panel">
            <div className="section-heading">
              <div>
                <h2>#{resource.data.id?.slice(0, 8)}</h2>
                <p className="muted small">
                  {resource.data.confirmedAt && date(resource.data.confirmedAt)}
                </p>
              </div>
              <span className="count-pill">
                <Icon name="check" /> Confirmed
              </span>
            </div>
            <p className="muted small">Order reference: {resource.data.id}</p>
            <div
              className="overflow-x-auto"
              role="region"
              aria-label="Order items table"
              tabIndex={0}
            >
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Price at purchase</th>
                    <th>Quantity</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {resource.data.items.map((i) => (
                    <tr key={i.productId}>
                      <td>{i.name}</td>
                      <td>{money(i.price)}</td>
                      <td>{i.quantity}</td>
                      <td>{money(i.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="order-total">Total {money(resource.data.total)}</p>
            <p className="muted small">Confirmed orders cannot be edited or deleted.</p>
          </div>
        )}
      </LoadState>
    </section>
  );
}
