import { useEffect, useRef } from 'react';

export default function CatalogAutoLoad({
  enabled,
  loading,
  generation,
  onLoad,
}: {
  enabled: boolean;
  loading: boolean;
  generation: number;
  onLoad: () => void;
}) {
  const sentinel = useRef<HTMLDivElement>(null);
  const load = useRef(onLoad);
  load.current = onLoad;
  useEffect(() => {
    const element = sentinel.current;
    if (!element || !enabled || loading) return;
    let active = true;
    let requested = false;
    const next = () => {
      if (!active || requested) return;
      requested = true;
      load.current();
    };
    if (typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) next();
        },
        { rootMargin: '600px 0px' },
      );
      observer.observe(element);
      return () => {
        active = false;
        observer.disconnect();
      };
    }
    const check = () => {
      if (element.getBoundingClientRect().top <= window.innerHeight + 600) next();
    };
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    check();
    return () => {
      active = false;
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, [enabled, loading, generation]);
  return (
    <div ref={sentinel} className="catalog-auto-load" role="status" aria-live="polite">
      {loading ? (
        'Loading more…'
      ) : (
        <span className="sr-only">Scroll to explore more products.</span>
      )}
    </div>
  );
}
