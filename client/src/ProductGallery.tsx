import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { ProductCard } from './components';
import type { Product } from './types';
import type { ProductBatch } from './catalog-feed';
import imageSizes from './catalog-image-sizes.json';

const subscribeWidth = (update: () => void) => {
  window.addEventListener('resize', update);
  return () => window.removeEventListener('resize', update);
};
const getColumnCount = () => (window.innerWidth >= 1024 ? 3 : 2);
const getIsMobile = () => window.innerWidth < 768;
export function ProductGallery({ batches }: { batches: ProductBatch[] }) {
  const count = useSyncExternalStore(subscribeWidth, getColumnCount, () => 1);
  const isMobile = useSyncExternalStore(subscribeWidth, getIsMobile, () => false);
  const [activeMobileRow, setActiveMobileRow] = useState(0);
  const onMobileRowLoaded = useCallback((rowIndex: number) => {
    setActiveMobileRow((current) => (current === rowIndex ? current + 1 : current));
  }, []);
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
  if (isMobile) {
    let rowStart = 0;
    return (
      <div className="catalog-mobile-product-list">
        {batches.map((batch) => {
          const start = rowStart;
          rowStart += Math.ceil(batch.items.length / 2);
          return (
            <ProductGalleryBatch
              key={batch.key}
              items={batch.items}
              mobileStartRow={start}
              activeMobileRow={activeMobileRow}
              onMobileRowLoaded={onMobileRowLoaded}
            />
          );
        })}
      </div>
    );
  }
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
  mobileStartRow,
  activeMobileRow = 0,
  onMobileRowLoaded,
}: {
  items: Product[];
  mobileStartRow?: number;
  activeMobileRow?: number;
  onMobileRowLoaded?: (rowIndex: number) => void;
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
        mobileStartRow === undefined ? (
          <div className="product-grid">
            {items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <MobileProductBatch
            items={items}
            startRow={mobileStartRow}
            activeRow={activeMobileRow}
            onRowLoaded={onMobileRowLoaded || (() => {})}
          />
        )
      )}
    </div>
  );
});

function MobileProductBatch({
  items,
  startRow,
  activeRow,
  onRowLoaded,
}: {
  items: Product[];
  startRow: number;
  activeRow: number;
  onRowLoaded: (rowIndex: number) => void;
}) {
  const rows: Product[][] = [];
  for (let index = 0; index < items.length; index += 2) rows.push(items.slice(index, index + 2));
  return (
    <div className="catalog-mobile-batch">
      {rows.map((row, index) => (
        <MobileProductRow
          key={startRow + index}
          items={row}
          rowIndex={startRow + index}
          loadEnabled={startRow + index <= activeRow}
          revealed={startRow + index < activeRow}
          onRowLoaded={onRowLoaded}
        />
      ))}
    </div>
  );
}

function MobileProductRow({
  items,
  rowIndex,
  loadEnabled,
  revealed,
  onRowLoaded,
}: {
  items: Product[];
  rowIndex: number;
  loadEnabled: boolean;
  revealed: boolean;
  onRowLoaded: (rowIndex: number) => void;
}) {
  const expectedImages = items.filter((product) => product.imageUrl).length;
  const settledProducts = useRef(new Set<string>());
  const notified = useRef(false);
  const markSettled = useCallback(
    (productId: string) => {
      if (notified.current || settledProducts.current.has(productId)) return;
      settledProducts.current.add(productId);
      if (settledProducts.current.size >= expectedImages) {
        notified.current = true;
        onRowLoaded(rowIndex);
      }
    },
    [expectedImages, onRowLoaded, rowIndex],
  );
  useEffect(() => {
    if (loadEnabled && expectedImages === 0 && !notified.current) {
      notified.current = true;
      onRowLoaded(rowIndex);
    }
  }, [expectedImages, loadEnabled, onRowLoaded, rowIndex]);
  return (
    <div className={`catalog-mobile-product-row${revealed ? ' is-revealed' : ''}`}>
      {items.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          imageLoadEnabled={loadEnabled}
          eagerImage={rowIndex === 0}
          onImageSettled={product.imageUrl ? () => markSettled(product.id) : undefined}
        />
      ))}
    </div>
  );
}
