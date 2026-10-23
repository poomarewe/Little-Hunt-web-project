import { Component, lazy, Suspense, useEffect, type ReactNode } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useLocation,
} from 'react-router-dom';
import { SessionProvider, useSession } from './session';
import { useAction } from './api';
import { Notice } from './components';
import { NotificationProvider, PendingFeedback } from './notifications';
import { BottomNavigation, SiteHeader } from './Navigation';
import { Catalog } from './pages/Catalog';
import ShopFooter from './ShopFooter';
import { PageMetadata } from './metadata';

const ProductDetail = lazy(() =>
  import('./pages/ProductDetail').then((page) => ({ default: page.ProductDetail })),
);
const AuthPage = lazy(() => import('./pages/Account').then((page) => ({ default: page.AuthPage })));
const Profile = lazy(() => import('./pages/Account').then((page) => ({ default: page.Profile })));
const CartPage = lazy(() => import('./pages/Orders').then((page) => ({ default: page.CartPage })));
const Orders = lazy(() => import('./pages/Orders').then((page) => ({ default: page.Orders })));
const OrderDetail = lazy(() =>
  import('./pages/Orders').then((page) => ({ default: page.OrderDetail })),
);
const AdminProducts = lazy(() =>
  import('./pages/Admin').then((page) => ({ default: page.AdminProducts })),
);
const AdminProductEdit = lazy(() =>
  import('./pages/Admin').then((page) => ({ default: page.AdminProductEdit })),
);
const AdminMembers = lazy(() =>
  import('./pages/Admin').then((page) => ({ default: page.AdminMembers })),
);
const MemberOrders = lazy(() =>
  import('./pages/Admin').then((page) => ({ default: page.MemberOrders })),
);
const ShopInformation = lazy(() =>
  import('./pages/ShopInformation').then((page) => ({ default: page.ShopInformation })),
);

class RouteErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <section className="content" role="alert">
        <h1>Unable to open this page</h1>
        <p>Check your connection, then reload to try again.</p>
        <button onClick={() => window.location.reload()}>Reload page</button>
      </section>
    ) : (
      this.props.children
    );
  }
}

function Guard({ children, role }: { children: ReactNode; role?: 'member' | 'admin' }) {
  const { user, loading, error, refreshUser } = useSession();
  if (loading) return <p className="empty">Checking your account…</p>;
  if (error)
    return (
      <div className="content">
        <Notice error={error} />
        <button onClick={() => void refreshUser()}>Try again</button>
      </div>
    );
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role)
    return (
      <section className="content">
        <h1>Access denied</h1>
        <Link to="/home">Back to home</Link>
      </section>
    );
  return <>{children}</>;
}
function Layout() {
  const session = useSession(),
    action = useAction(),
    navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    if (location.hash !== '#search') window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);
  return (
    <div
      className={`shop-shell${location.pathname === '/home' ? ' home-shell' : ''}${['/login', '/register'].includes(location.pathname) ? ' auth-shell' : ''}`}
    >
      <SiteHeader
        user={session.user}
        cartCount={session.cartCount}
        busy={action.busy}
        onLogout={() =>
          void action.run(async () => {
            await session.logout();
            navigate('/home');
          })
        }
      />
      <div className="top-notice">
        <Notice error={action.error || session.error} />
      </div>
      <main className="app-main">
        <PageMetadata />
        <RouteErrorBoundary key={location.pathname}>
          <Suspense
            fallback={
              <div className="resource-skeleton" role="status" aria-label="Loading page">
                <span className="skeleton-line" />
                <span className="skeleton-block" />
                <span className="sr-only">Loading page…</span>
              </div>
            }
          >
            <Routes>
              <Route path="/" element={<Navigate to="/home" replace />} />
              <Route path="/home" element={<Catalog />} />
              <Route path="/policy" element={<ShopInformation kind="policy" />} />
              <Route path="/guidelines" element={<ShopInformation kind="guidelines" />} />
              <Route path="/products/:id" element={<ProductDetail />} />
              <Route path="/login" element={<AuthPage key="login" />} />
              <Route path="/register" element={<AuthPage key="register" register />} />
              <Route
                path="/profile"
                element={
                  <Guard>
                    <Profile />
                  </Guard>
                }
              />
              <Route
                path="/cart"
                element={
                  <Guard role="member">
                    <CartPage />
                  </Guard>
                }
              />
              <Route
                path="/orders"
                element={
                  <Guard>
                    <Orders />
                  </Guard>
                }
              />
              <Route
                path="/orders/:id"
                element={
                  <Guard>
                    <OrderDetail />
                  </Guard>
                }
              />
              <Route
                path="/admin/products"
                element={
                  <Guard role="admin">
                    <AdminProducts />
                  </Guard>
                }
              />
              <Route
                path="/admin/products/:id"
                element={
                  <Guard role="admin">
                    <AdminProductEdit />
                  </Guard>
                }
              />
              <Route
                path="/admin/members"
                element={
                  <Guard role="admin">
                    <AdminMembers />
                  </Guard>
                }
              />
              <Route
                path="/admin/members/:id/orders"
                element={
                  <Guard role="admin">
                    <MemberOrders />
                  </Guard>
                }
              />
              <Route
                path="*"
                element={
                  <section className="content">
                    <h1>Page not found</h1>
                    <Link to="/home">Back to home</Link>
                  </section>
                }
              />
            </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </main>
      <BottomNavigation role={session.user?.role} cartCount={session.cartCount} />
      <ShopFooter />
    </div>
  );
}
export default function App() {
  return (
    <NotificationProvider>
      <PendingFeedback />
      <BrowserRouter>
        <SessionProvider>
          <Layout />
        </SessionProvider>
      </BrowserRouter>
    </NotificationProvider>
  );
}
