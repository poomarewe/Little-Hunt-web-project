import { memo, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ProductCard } from './components';
import type { Product } from './types';
import type { ProductBatch } from './catalog-feed';
import imageSizes from './catalog-image-sizes.json';

const subscribeWidth = (update: () => void) => {
  window.addEventListener('resize', update);
  return () => window.removeEventListener('resize', update);
};
const getColumnCount = () => (window.innerWidth >= 1024 ? 3 : window.innerWidth >= 640 ? 2 : 1);
export function ProductGallery({ batches }: { batches: ProductBatch[] }) {
  const count = useSyncExternalStore(subscribeWidth, getColumnCount, () => 1);
  const columns = useMemo(() => {
    const result: ProductBatch[][] = Array.from({ length: count }, () => []);
    const heights = Array(count).fill(0);
    for (const batch of batches) {
      const groups: Product[][] = Array.from({ length: count }, () => []);
      for (const product of batch.items) {
        const column = heights.indexOf(Math.min(...heights));
        groups[column].push(product);
        const dimensions = (imageSizes as Record<string, number[]>)[product.imageUrl || ''] || [
          800, 1000,
        ];
        heights[column] += dimensions[1] / dimensions[0] + 0.06;
      }
      groups.forEach((items, column) => {
        if (items.length) result[column].push({ key: batch.key, items });
      });
    }
    return result;
  }, [batches, count]);
  return (
    <div className="catalog-batches">
      {columns.map((column, index) => (
        <div className="catalog-column" key={index}>
          {column.map((batch) => (
            <ProductGalleryBatch key={batch.key} items={batch.items} />
          ))}
        </div>
      ))}
    </div>
  );
}

const callbacks = new WeakMap<Element, (visible: boolean) => void>();
let observer: IntersectionObserver | undefined;
function watch(element: Element, callback: (visible: boolean) => void) {
  if (!('IntersectionObserver' in window)) return () => {};
  observer ||= new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => callbacks.get(entry.target)?.(entry.isIntersecting));
    },
    { rootMargin: '1200px 0px' },
  );
  callbacks.set(element, callback);
  observer.observe(element);
  return () => {
    observer?.unobserve(element);
    callbacks.delete(element);
  };
}

// Keep measured space for distant batches while unmounting their images and controls.
export const ProductGalleryBatch = memo(function ProductGalleryBatch({
  items,
}: {
  items: Product[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const height = useRef(0);
  const width = useRef(0);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    return watch(element, (near) => {
      if (near || element.contains(document.activeElement)) setVisible(true);
      else if (height.current > 0) setVisible(false);
    });
  }, []);
  useEffect(() => {
    const element = ref.current;
    if (!element || !visible) return;
    const measure = () => {
      height.current = element.getBoundingClientRect().height;
      width.current = element.clientWidth;
    };
    measure();
    if (!('ResizeObserver' in window)) return;
    const resize = new ResizeObserver(measure);
    resize.observe(element);
    return () => resize.disconnect();
  }, [visible]);
  useEffect(() => {
    const onResize = () => {
      if (ref.current?.clientWidth !== width.current) setVisible(true);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return (
    <div
      ref={ref}
      className="catalog-batch"
      style={visible ? undefined : { height: height.current }}
      data-rendered={visible}
    >
      {visible && (
        <div className="product-grid">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
});
