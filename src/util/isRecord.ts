/** @deprecated Will be removed from public exports */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!(value && typeof value === 'object' && !Array.isArray(value));
}
