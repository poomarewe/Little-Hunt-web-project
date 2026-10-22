import { useState } from 'react';
import CatalogSearch from './CatalogSearch';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { Member } from './types';
import { Icon, type IconName } from './design';
import ShopFooter from './ShopFooter';

export function SiteHeader({
  user,
  cartCount,
  busy,
  onLogout,
}: {
  user: Member | null;
  cartCount: number;
  busy: boolean;
  onLogout: () => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const [headerQuery, setHeaderQuery] = useState('');
  const isHome = location.pathname === '/home';
  const searchActive = isHome && location.hash === '#search';
  const path = location.pathname;
  const back = /^\/products\/[^/]+$/.test(path)
    ? { to: '/home', label: 'Back to products' }
    : /^\/orders\/[^/]+$/.test(path)
      ? { to: '/orders', label: 'Back to order history' }
      : /^\/admin\/products\/[^/]+$/.test(path)
        ? { to: '/admin/products', label: 'Back to manage products' }
        : /^\/admin\/members\/[^/]+\/orders$/.test(path)
          ? { to: '/admin/members', label: 'Back to manage members' }
          : ['/cart', '/profile'].includes(path)
            ? { to: '/home', label: 'Back to shop' }
            : null;

  function railLink(to: string, label: string, icon: IconName, active = false, badge = 0) {
    return (
      <Link
        to={to}
        className={`rail-link${active ? ' is-active' : ''}`}
        aria-label={label}
        title={label}
        aria-current={active ? 'page' : undefined}
      >
        <Icon name={icon} />
        <span className="rail-label" aria-hidden="true">
          {label}
        </span>
        {badge > 0 && <span className="rail-badge">{badge > 99 ? '99+' : badge}</span>}
      </Link>
    );
  }
  return (
    <>
      <aside className="navigation-rail">
        <Link className="rail-logo" to="/home" aria-label="little haunt Home" title="little haunt">
          <Icon name="leaf" />
          <span className="rail-label" aria-hidden="true">
            little haunt
          </span>
        </Link>
        <nav className="rail-main" aria-label="Main navigation">
          {railLink('/home', 'Shop all', 'store', isHome && !searchActive)}
          {railLink('/home#search', 'Search', 'search', searchActive)}
          <span className="rail-divider" />
          {railLink(
            user ? '/orders' : '/login',
            'Order history',
            'orders',
            !!user && location.pathname.startsWith('/orders'),
          )}
          {user?.role === 'admin' ? (
            <>
              {railLink(
                '/admin/products',
                'Manage store',
                'store',
                location.pathname.startsWith('/admin/products') &&
                  !location.pathname.endsWith('/new'),
              )}
              {railLink(
                '/admin/members',
                'Manage members',
                'user',
                location.pathname.startsWith('/admin/members'),
              )}
              {railLink(
                '/admin/products/new',
                'Add product',
                'plus',
                location.pathname === '/admin/products/new',
              )}
            </>
          ) : (
            railLink(
              user ? '/cart' : '/login',
              `Cart${user ? ` ${cartCount} items` : ''}`,
              'bag',
              !!user && location.pathname === '/cart',
              user ? cartCount : 0,
            )
          )}
        </nav>
        <nav className="rail-account" aria-label="Your account">
          {railLink(
            user ? '/profile' : '/login',
            user ? 'My account' : 'Sign in',
            'user',
            location.pathname === '/profile',
          )}
          {!user && railLink('/register', 'Sign up', 'plus')}
        </nav>
        <ShopFooter className="rail-footer" accountHref={user ? '/profile' : '/login'} />
      </aside>
      <header className="site-header site-header-search">
        <Link className="shop-logo" to="/home" aria-label="little haunt Home">
          <span className="logo-mark">
            <Icon name="leaf" />
          </span>
          <span>
            little haunt<span className="logo-caption">Little joys, every day</span>
          </span>
        </Link>
        {back && (
          <Link className="header-back" to={back.to} aria-label={back.label} title={back.label}>
            <Icon name="arrowLeft" />
          </Link>
        )}
        <div id="header-search-slot" className="header-search-slot">
          {!isHome && (
            <CatalogSearch
              embedded
              query={headerQuery}
              onQuery={setHeaderQuery}
              onSearch={() => {
                const query = headerQuery.trim();
                navigate(query ? `/home?q=${encodeURIComponent(query)}` : '/home');
              }}
            />
          )}
        </div>
        <Link
          className="header-account"
          to={user ? '/profile' : '/login'}
          aria-label={user ? 'My account' : 'Sign in'}
        >
          {user?.photoUrl ? <img src={user.photoUrl} alt="" /> : <Icon name="user" />}
        </Link>
      </header>
    </>
  );
}

export function BottomNavigation({
  role,
  cartCount = 0,
}: {
  role?: Member['role'];
  cartCount?: number;
}) {
  const location = useLocation();
  const searchActive = location.pathname === '/home' && location.hash === '#search';
  const centralTarget = role === 'admin' ? '/admin/products/new' : role ? '/cart' : '/login';
  const items: { to: string; label: string; icon: IconName; active: boolean }[] = [
    {
      to: '/home',
      label: 'Home',
      icon: 'home',
      active: location.pathname === '/home' && !searchActive,
    },
    {
      to: role ? '/orders' : '/login',
      label: 'Orders',
      icon: 'orders',
      active: location.pathname.startsWith('/orders'),
    },
    {
      to: centralTarget,
      label: role === 'admin' ? 'Add product' : 'Cart',
      icon: role === 'admin' ? 'plus' : 'bag',
      active: location.pathname === centralTarget && !!role,
    },
    { to: '/home#search', label: 'Search', icon: 'search', active: searchActive },
    {
      to: role ? '/profile' : '/login',
      label: 'Account',
      icon: 'user',
      active:
        location.pathname === '/profile' ||
        (!role && ['/login', '/register'].includes(location.pathname)),
    },
  ];
  return (
    <div className="bottom-nav-shell">
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {items.map((item, index) => (
          <Link
            key={item.label}
            to={item.to}
            className={`${index === 2 ? 'nav-primary' : 'bottom-nav-item'}${item.active ? ' is-active' : ''}`}
            title={item.label}
            aria-current={item.active ? 'page' : undefined}
            aria-label={
              index === 2
                ? role === 'admin'
                  ? 'Add product'
                  : `Open cart${role ? ` ${cartCount} items` : ''}`
                : item.label
            }
          >
            {index === 2 ? (
              <>
                <span className="nav-primary-circle">
                  <Icon name={item.icon} />
                  {role === 'member' && cartCount > 0 && (
                    <span className="cart-badge">{cartCount > 99 ? '99+' : cartCount}</span>
                  )}
                </span>
                <span className="sr-only">{item.label}</span>
              </>
            ) : (
              <>
                <span className="nav-icon-wrap">
                  <Icon name={item.icon} />
                </span>
                <span className="sr-only">{item.label}</span>
              </>
            )}
          </Link>
        ))}
      </nav>
    </div>
  );
}
