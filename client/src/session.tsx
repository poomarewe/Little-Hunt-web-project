import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Member, Cart, Product } from './types';
import { api, ApiError, json } from './api';
interface Session {
  user: Member | null;
  loading: boolean;
  error: string;
  cartCount: number;
  refreshUser: () => Promise<void>;
  refreshCart: () => Promise<void>;
  logout: () => Promise<void>;
  adjustCartCount: (delta: number) => void;
  addToCart: (productId: string, quantity: number, product?: Product) => Promise<void>;
  cartSnapshot: Cart | null;
  cartSyncing: boolean;
  acceptUser: (member: Member) => void;
  saveName: (name: string) => Promise<void>;
  updatePhotoUrl: (url: string) => void;
}
const Context = createContext<Session>(null!);
export const useSession = () => useContext(Context);
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Member | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [cartCount, setCartCount] = useState(0);
  const [cartSnapshot, setCartSnapshot] = useState<Cart | null>(null);
  const [cartSyncing, setCartSyncing] = useState(false);
  const cartVersion = useRef(0);
  const sessionVersion = useRef(0);
  const userRequest = useRef(0);
  const pendingAdds = useRef(0);
  const pendingName = useRef(false);
  const scope = sessionVersion.current;
  const adjustCartCount = useCallback(
    (delta: number) => {
      if (scope !== sessionVersion.current) return;
      cartVersion.current++;
      setCartCount((value) => Math.max(0, value + delta));
    },
    [scope],
  );
  const refreshUser = useCallback(async () => {
    if (pendingName.current) return;
    const request = ++userRequest.current;
    setError('');
    try {
      const member = await api<Member>('/auth/me');
      if (request !== userRequest.current) return;
      setUser(member);
    } catch (e) {
      if (request !== userRequest.current) return;
      if (e instanceof ApiError && [401, 403].includes(e.status)) {
        sessionVersion.current++;
        pendingAdds.current = 0;
        setUser(null);
        setCartCount(0);
        setCartSnapshot(null);
        setCartSyncing(false);
        cartVersion.current++;
      } else setError(e instanceof Error ? e.message : 'Unable to connect. Please try again.');
    } finally {
      if (request === userRequest.current) setLoading(false);
    }
  }, []);
  const refreshCart = useCallback(async () => {
    if (user?.role !== 'member') {
      setCartCount(0);
      return;
    }
    if (pendingAdds.current > 0) return;
    const version = ++cartVersion.current;
    try {
      const cart = await api<Cart>('/cart');
      if (version === cartVersion.current && pendingAdds.current === 0) {
        setCartCount(cart.quantity);
        if (Array.isArray(cart.items)) setCartSnapshot(cart);
      }
    } catch {
      /* Keep the last known badge on temporary connection failures. */
    }
  }, [user]);
  function acceptUser(member: Member) {
    userRequest.current++;
    sessionVersion.current++;
    pendingAdds.current = 0;
    setCartCount(0);
    setCartSnapshot(null);
    setCartSyncing(false);
    cartVersion.current++;
    setUser(member);
    setError('');
    setLoading(false);
  }
  function updatePhotoUrl(url: string) {
    userRequest.current++;
    setUser((current) => (current ? { ...current, photoUrl: url } : current));
  }
  async function saveName(name: string) {
    if (!user) return;
    pendingName.current = true;
    userRequest.current++;
    const previous = user;
    const version = sessionVersion.current;
    setUser((current) => (current?.id === previous.id ? { ...current, name } : current));
    try {
      const saved = await api<Member>('/members/me', json('PATCH', { name }));
      setUser((current) =>
        sessionVersion.current === version && current?.id === previous.id ? saved : current,
      );
    } catch (error) {
      setUser((current) =>
        sessionVersion.current === version && current?.id === previous.id
          ? { ...current, name: previous.name }
          : current,
      );
      throw error;
    } finally {
      pendingName.current = false;
    }
  }
  function changeSnapshot(productId: string, delta: number, product?: Product) {
    setCartSnapshot((current) => {
      const cart = current || { id: null, status: 'draft', items: [], quantity: 0, total: '0.00' };
      const exists = cart.items.some((item) => item.productId === productId);
      const items = cart.items.flatMap((item) => {
        if (item.productId !== productId) return [item];
        const next = item.quantity + delta;
        return next > 0
          ? [{ ...item, quantity: next, subtotal: (Number(item.price) * next).toFixed(2) }]
          : [];
      });
      if (!exists && delta > 0 && product)
        items.push({
          productId,
          quantity: delta,
          name: product.name,
          price: product.price,
          subtotal: (Number(product.price) * delta).toFixed(2),
          imageUrl: product.imageUrl,
        });
      return {
        ...cart,
        items,
        quantity: items.reduce((sum, item) => sum + item.quantity, 0),
        total: items.reduce((sum, item) => sum + Number(item.subtotal), 0).toFixed(2),
      };
    });
  }
  async function addToCart(productId: string, quantity: number, product?: Product) {
    if (user?.role !== 'member') throw new Error('Please sign in with a member account.');
    const version = sessionVersion.current;
    pendingAdds.current++;
    setCartSyncing(true);
    adjustCartCount(quantity);
    changeSnapshot(productId, quantity, product);
    try {
      const saved = await api<Cart>('/cart/items', {
        ...json('POST', { productId, quantity }),
        keepalive: true,
      });
      if (version === sessionVersion.current && saved?.id)
        setCartSnapshot((current) => (current ? { ...current, id: saved.id } : current));
    } catch (error) {
      if (version !== sessionVersion.current) return;
      adjustCartCount(-quantity);
      changeSnapshot(productId, -quantity);
      throw error;
    } finally {
      if (version === sessionVersion.current) {
        pendingAdds.current--;
        if (pendingAdds.current === 0) {
          void refreshCart().finally(() => {
            if (version === sessionVersion.current && pendingAdds.current === 0)
              setCartSyncing(false);
          });
        }
      }
    }
  }
  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);
  useEffect(() => {
    void refreshCart();
  }, [refreshCart]);
  useEffect(() => {
    const onFocus = () => void refreshUser();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshUser]);
  async function logout() {
    try {
      await api('/auth/logout', json('POST'));
    } catch (e) {
      if (!(e instanceof ApiError) || ![401, 403].includes(e.status)) throw e;
    }
    sessionVersion.current++;
    userRequest.current++;
    pendingAdds.current = 0;
    cartVersion.current++;
    setUser(null);
    setCartCount(0);
    setCartSnapshot(null);
    setCartSyncing(false);
  }
  return (
    <Context.Provider
      value={{
        user,
        loading,
        error,
        cartCount,
        refreshUser,
        refreshCart,
        logout,
        adjustCartCount,
        addToCart,
        cartSnapshot,
        cartSyncing,
        acceptUser,
        saveName,
        updatePhotoUrl,
      }}
    >
      {children}
    </Context.Provider>
  );
}
