// Log only machine-readable codes; error messages may contain connection credentials.
export function reportServerError(context: string, error: unknown) {
  const codes = (value: unknown): string[] => {
    if (!value || typeof value !== 'object') return [];
    const item = value as { code?: unknown; errors?: unknown[] };
    const own = typeof item.code === 'string' && /^[A-Z0-9_]{2,64}$/.test(item.code)
      ? [item.code]
      : [];
    return [...own, ...(Array.isArray(item.errors) ? item.errors.flatMap(codes) : [])];
  };
  const message = error instanceof Error ? error.message : '';
  const reason = [
    ['tenant-or-user-not-found', /tenant or user not found/i],
    ['database-password-rejected', /password authentication failed/i],
    ['pooler-circuit-breaker', /circuit breaker/i],
    ['database-connection-limit', /max.?clients|too many connections/i],
    ['database-upstream-unavailable', /connection refused|unable to establish connection/i],
  ].find(([, pattern]) => (pattern as RegExp).test(message))?.[0];
  console.error(context, { codes: [...new Set(codes(error))].slice(0, 8), ...(reason ? { reason } : {}) });
}
