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
  console.error(context, { codes: [...new Set(codes(error))].slice(0, 8) });
}
