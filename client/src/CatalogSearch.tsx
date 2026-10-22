import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { Icon } from './design';

export default function CatalogSearch({
  query,
  onQuery,
  onSearch,
  embedded = false,
}: {
  embedded?: boolean;
  query: string;
  onQuery: (value: string) => void;
  onSearch: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const location = useLocation();
  const [headerTarget, setHeaderTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!embedded) setHeaderTarget(document.getElementById('header-search-slot'));
  }, [embedded]);
  useEffect(() => {
    if (location.hash === '#search') {
      input.current?.focus();
      input.current?.scrollIntoView({
        behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
        block: 'center',
      });
    }
  }, [location.key, location.hash, headerTarget]);
  const form = (
    <form
      className="search-box"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch();
      }}
    >
      <Icon name="search" className="search-icon" />
      <input
        ref={input}
        id="product-search"
        type="search"
        placeholder="Search for your next favorite"
        aria-label="Search"
        lang="en"
        value={query}
        onChange={(event) => onQuery(event.target.value)}
      />
      <button type="submit" className="search-submit" aria-label="Search">
        <Icon name="arrow" />
      </button>
    </form>
  );
  if (embedded) return form;
  if (headerTarget) return createPortal(form, headerTarget);
  return (
    <section className="home-intro" aria-label="Search products">
      {form}
    </section>
  );
}
