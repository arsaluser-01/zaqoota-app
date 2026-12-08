export type StructuredImportAttempt = { fingerprint: string; id: string };

export function structuredImportAttempt(
  pending: StructuredImportAttempt | null, restaurantId: string, rows: unknown[], makeId = () => crypto.randomUUID(),
): StructuredImportAttempt {
  const fingerprint = JSON.stringify([restaurantId, rows]);
  return pending?.fingerprint === fingerprint ? pending : { fingerprint, id: makeId() };
}

export function parseStructuredImportReceipt(value: unknown, selectedCount: number) {
  if (!value || typeof value !== 'object') return null;
  const { imported, skipped } = value as Record<string, unknown>;
  if (typeof imported !== 'number' || !Number.isSafeInteger(imported) || imported < 0 ||
      typeof skipped !== 'number' || !Number.isSafeInteger(skipped) || skipped < 0 ||
      imported + skipped !== selectedCount) return null;
  return { imported, skipped };
}

export function structuredImportRejection(error: unknown, recovering: boolean): 'review' | 'access' | null {
  // A rejection during reconciliation says nothing about whether the original
  // request committed. Only an authoritative first-attempt failure unlocks edits.
  if (recovering || !error || typeof error !== 'object') return null;
  const { code, message } = error as Record<string, unknown>;
  if (code === '42501') return 'access';
  if ((code === '22023' && message !== 'Import request already used') || code === '23514') return 'review';
  return null;
}
