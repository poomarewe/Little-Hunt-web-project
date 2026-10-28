import { Link, NavLink, Outlet, useSearchParams } from 'react-router-dom';
import { date, money, useResource } from '../api';
import { LoadState } from '../components';
import { Icon } from '../design';
import type { AdminDashboardData } from '../types';

export function AdminWorkspace() {
  return (
    <section className="content secondary-page admin-workspace">
      <div className="admin-workspace-heading">
        <div>
          <p className="eyebrow">LITTLE HAUNT / ADMIN</p>
          <p className="admin-workspace-title">Your store, in one place.</p>
        </div>
        <Link to="/home" className="admin-shop-link">
          View shop <Icon name="arrow" />
        </Link>
      </div>
      <nav className="admin-workspace-nav" aria-label="Store management">
        <NavLink end to="/admin">
          <Icon name="home" /> Dashboard
        </NavLink>
        <NavLink to="/admin/products">
          <Icon name="store" /> Products
        </NavLink>
        <NavLink to="/admin/members">
          <Icon name="user" /> Members
        </NavLink>
      </nav>
      <Outlet />
    </section>
  );
}

const shortDate = (value: string) =>
  new Date(`${value}T12:00:00+07:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Bangkok',
  });

export function AdminDashboard() {
  const [params, setParams] = useSearchParams();
  const requestedDays = Number(params.get('days') || 30);
  const days = [7, 30, 90].includes(requestedDays) ? requestedDays : 30;
  const resource = useResource<AdminDashboardData>(`/admin/dashboard?days=${days}`);
  const data = resource.data;
  const maxRevenue = Math.max(1, ...(data?.daily.map((day) => Number(day.revenue)) || []));
  return (
    <div className="admin-page admin-dashboard">
      <div className="section-heading admin-page-heading">
        <div>
          <h1>Store overview</h1>
          <p className="muted">A little look at how your store is doing.</p>
        </div>
        <div className="admin-heading-actions">
          <button
            className="secondary"
            disabled={resource.loading || resource.refreshing}
            onClick={resource.refresh}
          >
            {resource.refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
          <Link className="button" to="/admin/products/new">
            <Icon name="plus" /> Add product
          </Link>
        </div>
      </div>
      <div className="admin-period-row">
        <div className="admin-periods" role="group" aria-label="Sales period">
          {[7, 30, 90].map((period) => (
            <button
              key={period}
              aria-pressed={days === period}
              onClick={() => setParams({ days: String(period) })}
            >
              Last {period} days
            </button>
          ))}
        </div>
        <span>THB · Bangkok time · Includes today</span>
      </div>
      <LoadState {...resource} retry={resource.refresh}>
        {data && (
          <>
            <div className="admin-metrics">
              <article className="admin-metric admin-metric-featured">
                <span>Sales revenue</span>
                <strong>{money(data.revenue)}</strong>
                <small>Confirmed orders · Last {days} days</small>
                <Icon name="bag" />
              </article>
              <article className="admin-metric">
                <span>Orders</span>
                <strong>{data.orderCount.toLocaleString()}</strong>
                <small>Confirmed in this period</small>
                <Icon name="orders" />
              </article>
              <article className="admin-metric">
                <span>Items sold</span>
                <strong>{data.itemsSold.toLocaleString()}</strong>
                <small>Across all confirmed orders</small>
                <Icon name="store" />
              </article>
              <article className="admin-metric">
                <span>Average order</span>
                <strong>{money(data.averageOrder)}</strong>
                <small>Revenue per confirmed order</small>
                <Icon name="bag" />
              </article>
            </div>
            <div className="admin-overview-grid">
              <section className="panel admin-chart-panel" aria-labelledby="sales-title">
                <div className="admin-panel-heading">
                  <div>
                    <p className="eyebrow">THE BIG PICTURE</p>
                    <h2 id="sales-title">Sales over time</h2>
                  </div>
                  <span className="admin-chart-key">
                    <i /> Daily revenue
                  </span>
                </div>
                {data.orderCount === 0 ? (
                  <div className="admin-chart-empty">
                    <Icon name="bag" />
                    <h3>Your next chapter starts here.</h3>
                    <p>Confirmed orders will appear in your sales chart.</p>
                    <Link to="/admin/products">
                      Manage products <Icon name="arrow" />
                    </Link>
                  </div>
                ) : (
                  <>
                    <div
                      className="admin-chart"
                      role="img"
                      aria-label={`Daily sales revenue for the last ${days} days, total ${money(data.revenue)}. Open daily sales figures below for exact values.`}
                    >
                      <span className="admin-chart-ceiling">{money(maxRevenue)}</span>
                      <div className="admin-chart-bars">
                        {data.daily.map((day) => (
                          <div
                            key={day.date}
                            className="admin-chart-column"
                            title={`${shortDate(day.date)}: ${money(day.revenue)} · ${day.orders} orders`}
                          >
                            <span
                              style={{ height: `${(Number(day.revenue) / maxRevenue) * 100}%` }}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="admin-chart-axis">
                      <span>{shortDate(data.daily[0].date)}</span>
                      <span>{shortDate(data.daily[Math.floor(data.daily.length / 2)].date)}</span>
                      <span>{shortDate(data.daily[data.daily.length - 1].date)}</span>
                    </div>
                    <details className="admin-chart-details">
                      <summary>Daily sales figures</summary>
                      <div className="overflow-x-auto">
                        <table>
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>Orders</th>
                              <th>Revenue</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.daily.map((day) => (
                              <tr key={day.date}>
                                <td>{shortDate(day.date)}</td>
                                <td>{day.orders}</td>
                                <td>{money(day.revenue)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </details>
                  </>
                )}
                <p className="admin-sales-note">
                  Sales reflect confirmed order values. Payments are not collected by this shop.
                </p>
              </section>
              <aside className="panel admin-store-summary">
                <p className="eyebrow">MADE OF LITTLE THINGS</p>
                <h2>At a glance</h2>
                <div className="admin-lifetime">
                  <span>All-time sales</span>
                  <strong>{money(data.allTimeRevenue)}</strong>
                </div>
                <Link to="/admin/products">
                  <span>
                    <Icon name="store" /> Products
                  </span>
                  <strong>{data.productCount}</strong>
                  <Icon name="arrow" />
                </Link>
                <Link to="/admin/members">
                  <span>
                    <Icon name="user" /> Members
                  </span>
                  <strong>{data.memberCount}</strong>
                  <Icon name="arrow" />
                </Link>
                <Link className="button secondary" to="/admin/members#create-account">
                  <Icon name="plus" /> Create account
                </Link>
              </aside>
            </div>
            <div className="admin-overview-grid">
              <section className="panel admin-recent-orders" aria-labelledby="recent-title">
                <div className="admin-panel-heading">
                  <h2 id="recent-title">Recent orders</h2>
                  <span>Last {days} days</span>
                </div>
                {data.recentOrders.length ? (
                  <div
                    className="overflow-x-auto"
                    role="region"
                    aria-label="Recent orders table"
                    tabIndex={0}
                  >
                    <table>
                      <thead>
                        <tr>
                          <th>Order / Date</th>
                          <th>Customer</th>
                          <th>Items</th>
                          <th>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.recentOrders.map((order) => (
                          <tr key={order.id}>
                            <td>
                              <Link to={`/orders/${order.id}`}>
                                #{order.id.slice(0, 8)} <Icon name="arrow" />
                              </Link>
                              <div className="small muted">{date(order.confirmedAt)}</div>
                            </td>
                            <td>{order.memberName}</td>
                            <td>{order.quantity}</td>
                            <td className="admin-order-money">{money(order.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="empty">No confirmed orders in this period.</p>
                )}
              </section>
              <section className="panel admin-bestsellers" aria-labelledby="bestsellers-title">
                <div className="admin-panel-heading">
                  <h2 id="bestsellers-title">Little favorites</h2>
                  <span>Top sellers</span>
                </div>
                {data.topProducts.length ? (
                  <ol>
                    {data.topProducts.map((product, index) => (
                      <li key={product.id}>
                        <span className="admin-rank">0{index + 1}</span>
                        <div>
                          <Link to={`/admin/products/${product.id}`}>{product.name}</Link>
                          <small>{product.quantity} sold</small>
                        </div>
                        <strong>{money(product.revenue)}</strong>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="empty">Your best-selling products will appear here.</p>
                )}
              </section>
            </div>
          </>
        )}
      </LoadState>
    </div>
  );
}
