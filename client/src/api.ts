import { useCallback, useEffect, useId, useRef, useState } from 'react';
let cacheEpoch = 0;
const resourceCache = new Map<string, { data: unknown; at: number }>();
const cacheable = (path: string) =>
  /^\/(products(?:[/?]|$)|brands(?:[?]|$)|product-types(?:[?]|$))/.test(path);
export function cachedResource<T>(path: string): T | undefined {
  const cached = resourceCache.get(path);
  return cached && Date.now() - cached.at < 30000 ? (cached.data as T) : undefined;
}
const prefetches = new Map<string, Promise<unknown>>();
export async function prefetchResource(path: string) {
  if (cachedResource(path) !== undefined || prefetches.has(path)) return;
  const request = api(path);
  prefetches.set(path, request);
  try {
    await request;
  } catch {
    /* The destination handles errors and retry. */
  } finally {
    if (prefetches.get(path) === request) prefetches.delete(path);
  }
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const writing = !['GET', 'HEAD'].includes(method);
  const canRetry = method === 'GET' || method === 'HEAD';
  const invalidates = writing && (path.startsWith('/auth/') || cacheable(path));
  if (writing && path.startsWith('/auth/')) {
    resourceCache.clear();
    cacheEpoch++;
  }
  const epoch = cacheEpoch;
  const requestOptions: RequestInit = {
    ...options,
    credentials: 'same-origin',
    headers: {
      ...(options.body && !(options.body instanceof FormData)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...options.headers,
    },
  };
  let response: Response;
  for (let attempt = 0; ; attempt++) {
    options.signal?.throwIfAborted();
    try {
      response = await fetch(`/api${path}`, requestOptions);
      if (!canRetry || attempt > 0 || ![500, 502, 503, 504].includes(response.status)) break;
      // Release the failed response before trying a transient read failure once.
      await response.body?.cancel();
    } catch (error) {
      if (!canRetry || attempt > 0 || options.signal?.aborted || !(error instanceof TypeError))
        throw error;
    }
    await new Promise<void>((resolve, reject) => {
      const signal = options.signal;
      const abort = () => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
        reject(signal?.reason || new DOMException('Aborted', 'AbortError'));
      };
      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', abort);
        resolve();
      }, 350);
      signal?.addEventListener('abort', abort, { once: true });
      if (signal?.aborted) abort();
    });
  }
  if (response.status === 204) {
    if (invalidates) {
      resourceCache.clear();
      cacheEpoch++;
    }
    return undefined as T;
  }
  const data = await response
    .json()
    .catch(() => ({ message: 'The server is unavailable. Please try again.' }));
  if (!response.ok)
    throw new ApiError(
      response.status,
      data.message +
        (data.details?.length
          ? `: ${data.details.map((d: { field: string; message: string }) => `${d.field} ${d.message}`).join(', ')}`
          : ''),
    );
  if (invalidates) {
    resourceCache.clear();
    cacheEpoch++;
  } else if (!writing && epoch === cacheEpoch && !options.signal?.aborted && cacheable(path))
    resourceCache.set(path, { data, at: Date.now() });
  return data;
}
export const json = (method: string, body?: unknown): RequestInit => ({
  method,
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});
export const money = (value: string | number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'THB',
    currencyDisplay: 'narrowSymbol',
  }).format(Number(value));
export const date = (value: string) =>
  new Date(value).toLocaleString('en-GB', {
    timeZone: 'Asia/Bangkok',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
export function useResource<T>(path: string | null) {
  const [state, setState] = useState<{
    path: string | null;
    data?: T;
    error: string;
    loading: boolean;
  }>(() => ({
    path,
    data: path ? cachedResource<T>(path) : undefined,
    error: '',
    loading: !!path,
  }));
  const [version, setVersion] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    if (!path) {
      setState({ path, error: '', loading: false });
      return;
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    setState((current) => ({
      path,
      data: current.path === path ? current.data : cachedResource<T>(path),
      error: '',
      loading: true,
    }));
    void ((prefetches.get(path) as Promise<T>) || api<T>(path, { signal: controller.signal }))
      .then((data) => {
        if (!controller.signal.aborted) setState({ path, data, error: '', loading: false });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setState((current) => ({
            ...current,
            error: error instanceof Error ? error.message : 'Unable to connect. Please try again.',
            loading: false,
          }));
      });
    return () => controller.abort();
  }, [path, version]);
  const current =
    state.path === path
      ? state
      : { path, data: path ? cachedResource<T>(path) : undefined, loading: !!path, error: '' };
  const setData = useCallback(
    (data: T) => {
      controllerRef.current?.abort();
      if (path && cacheable(path)) resourceCache.set(path, { data, at: Date.now() });
      setState({ path, data, error: '', loading: false });
    },
    [path],
  );
  return {
    data: current.data,
    error: current.error,
    loading: current.loading && current.data === undefined,
    refreshing: current.loading && current.data !== undefined,
    refresh,
    setData,
  };
}
export function useAction() {
  const source = useId();
  const serial = useRef(0);
  const [notificationId, setNotificationId] = useState('');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [success, setSuccess] = useState('');
  const pending = useRef(false);
  async function run(work: () => Promise<void>, message = '') {
    if (pending.current) return;
    pending.current = true;
    setNotificationId(`${source}:${++serial.current}`);
    window.dispatchEvent(new CustomEvent('app-work', { detail: 1 }));
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await work();
      setSuccess(message);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      pending.current = false;
      window.dispatchEvent(new CustomEvent('app-work', { detail: -1 }));
      setBusy(false);
    }
  }
  return { busy, error, success, notificationId, run };
}
