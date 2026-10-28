import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const origin = 'https://web.harn.fun';
const defaultDescription =
  'Thoughtfully selected home, fragrance, and everyday finds. Discover your next favorite at little haunt.';
function meta(key: string, content: string, property = false) {
  const attribute = property ? 'property' : 'name';
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.append(element);
  }
  element.content = content;
}

export function setPageMetadata(
  title: string,
  description: string,
  pathname: string,
  index = true,
  image = '/share-preview.png',
) {
  document.title = title;
  meta('description', description);
  meta('robots', index ? 'index, follow, max-image-preview:large' : 'noindex, follow');
  meta('og:title', title, true);
  meta('og:description', description, true);
  meta('og:url', `${origin}${pathname}`, true);
  meta('og:image', new URL(image, origin).href, true);
  meta('twitter:title', title);
  meta('twitter:description', description);
  meta('twitter:image', new URL(image, origin).href);
  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.append(canonical);
  }
  canonical.href = `${origin}${pathname}`;
}

export function PageMetadata() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    const titles: Record<string, string> = {
      '/home': 'Shop everyday favorites',
      '/policy': 'Shop policy',
      '/guidelines': 'Shopping guidelines',
      '/login': 'Sign in',
      '/register': 'Create an account',
      '/cart': 'Shopping cart',
      '/orders': 'Your orders',
      '/profile': 'Your account',
      '/admin': 'Store dashboard',
      '/admin/products': 'Manage products',
      '/admin/members': 'Manage members',
    };
    const product = /^\/products\/[^/]+$/.test(pathname);
    const index = ['/home', '/policy', '/guidelines'].includes(pathname) || product;
    const title =
      titles[pathname] ||
      (product
        ? 'Product details'
        : pathname.startsWith('/admin')
          ? 'Shop management'
          : pathname.startsWith('/orders/')
            ? 'Order details'
            : 'Page not found');
    const descriptions: Record<string, string> = {
      '/policy':
        'Read the little haunt shop policy, including ordering, payment, and account information.',
      '/guidelines':
        'A simple guide to browsing little haunt, adding favorites to your cart, and following your order.',
    };
    setPageMetadata(
      `${title} | little haunt`,
      descriptions[pathname] || defaultDescription,
      pathname,
      index && !search,
    );
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'little haunt',
      url: origin,
      description: defaultDescription,
    });
    document.head.append(script);
    return () => script.remove();
  }, [pathname, search]);
  return null;
}
