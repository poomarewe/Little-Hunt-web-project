import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
  type CSSProperties,
} from 'react';
import { createPortal } from 'react-dom';

type Toast = {
  id: number;
  key: string;
  kind: 'error' | 'success';
  message: string;
  exiting?: boolean;
};
type Notify = (kind: Toast['kind'], message: string, eventId?: string) => void;
const Notifications = createContext<Notify | null>(null);
export function useNotify() {
  const notify = useContext(Notifications);
  if (!notify) throw new Error('Notifications require NotificationProvider');
  return notify;
}
const duration = 5000;
let nextId = 0;

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const notify = useCallback<Notify>((kind, message, eventId) => {
    const key = eventId ? `${kind}:${eventId}` : `${kind}:${message}`;
    setToasts((current) =>
      current.some((toast) => !toast.exiting && toast.key === key)
        ? current
        : [...current, { id: ++nextId, key, kind, message }],
    );
  }, []);
  const dismiss = useCallback(
    (id: number) =>
      setToasts((current) =>
        current.map((toast) => (toast.id === id ? { ...toast, exiting: true } : toast)),
      ),
    [],
  );
  const remove = useCallback(
    (id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)),
    [],
  );
  const active = toasts.filter((toast) => !toast.exiting);
  return (
    <Notifications.Provider value={notify}>
      {children}
      {toasts.length > 0 &&
        createPortal(
          <div className="toast-stack" aria-label="Notifications">
            {toasts.map((toast) => (
              <ToastPill
                key={toast.id}
                toast={toast}
                dismiss={dismiss}
                remove={remove}
                depth={
                  toast.exiting
                    ? 3
                    : Math.min(
                        3,
                        active.length - active.findIndex((item) => item.id === toast.id) - 1,
                      )
                }
              />
            ))}
          </div>,
          document.body,
        )}
    </Notifications.Provider>
  );
}

function ToastPill({
  toast,
  dismiss,
  remove,
  depth,
}: {
  toast: Toast;
  dismiss: (id: number) => void;
  remove: (id: number) => void;
  depth: number;
}) {
  const [remaining, setRemaining] = useState(duration);
  useEffect(() => {
    if (!toast.exiting) return;
    const timer = window.setTimeout(
      () => remove(toast.id),
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 650,
    );
    return () => window.clearTimeout(timer);
  }, [toast.exiting, toast.id, remove]);
  useEffect(() => {
    if (toast.exiting) return;
    const ticker = window.setInterval(
      () => setRemaining((value) => Math.max(0, value - 1000)),
      1000,
    );
    const timer = window.setTimeout(() => dismiss(toast.id), duration);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(ticker);
    };
  }, [toast.id, toast.exiting, dismiss]);
  return (
    <div
      className={`toast-slot${toast.exiting ? ' is-exiting' : ''}`}
      style={{ '--toast-depth': depth, zIndex: toast.exiting ? 0 : 10 - depth } as CSSProperties}
    >
      <div
        className={`toast-pill toast-${toast.kind}${toast.exiting ? ' is-exiting' : ''}`}
        role={toast.exiting ? undefined : toast.kind === 'error' ? 'alert' : 'status'}
        aria-hidden={toast.exiting || undefined}
        aria-atomic="true"
      >
        <span className="toast-symbol" aria-hidden="true">
          {toast.kind === 'error' ? '!' : '✓'}
        </span>
        <p>{toast.message}</p>
        <span className="toast-seconds" aria-hidden="true">
          {Math.ceil(remaining / 1000)}s
        </span>
        <button
          className="toast-close"
          type="button"
          aria-label="Close notification"
          disabled={toast.exiting}
          tabIndex={toast.exiting ? -1 : 0}
          onClick={() => dismiss(toast.id)}
        >
          ×
        </button>
        <span className="toast-track" aria-hidden="true">
          <span
            className="toast-progress"
            style={
              {
                animationDuration: `${duration}ms`,
                '--toast-remaining': `${(remaining / duration) * 100}%`,
              } as CSSProperties
            }
          />
        </span>
      </div>
    </div>
  );
}

export function Notice({
  error,
  success,
  notificationId,
}: {
  error?: string;
  success?: string;
  notificationId?: string;
}) {
  const notify = useContext(Notifications);
  if (!notify) throw new Error('Notice requires NotificationProvider');
  useEffect(() => {
    if (error) notify('error', error, notificationId);
  }, [error, notificationId, notify]);
  useEffect(() => {
    if (success) notify('success', success, notificationId);
  }, [success, notificationId, notify]);
  return null;
}

export function PendingFeedback() {
  const [pending, setPending] = useState(0);
  useEffect(() => {
    const update = (event: Event) =>
      setPending((count) => Math.max(0, count + (event as CustomEvent<number>).detail));
    window.addEventListener('app-work', update);
    return () => window.removeEventListener('app-work', update);
  }, []);
  return pending > 0 ? (
    <div className="pending-feedback" role="status">
      <span className="pending-track" aria-hidden="true">
        <span className="pending-rail" />
      </span>
      <span className="pending-label">Working…</span>
    </div>
  ) : null;
}
