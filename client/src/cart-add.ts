import { useId, useRef } from 'react';
import type { Product } from './types';
import { useSession } from './session';
import { useNotify } from './notifications';

export function useInstantCartAdd() {
  const session = useSession();
  const notify = useNotify();
  const source = useId();
  const serial = useRef(0);
  return (product: Product, quantity: number) => {
    if (session.user?.role !== 'member') return;
    const eventId = `${source}:cart:${++serial.current}`;
    const save = session.addToCart(product.id, quantity, product);
    notify('success', 'Added to cart.', eventId);
    void save.catch((error) => {
      notify(
        'error',
        `${error instanceof Error ? error.message : 'Unable to save your cart.'} This addition was undone.`,
        eventId,
      );
    });
  };
}
