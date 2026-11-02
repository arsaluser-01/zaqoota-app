export function errorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string' && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

export function isMissingRpc(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'PGRST202';
}

export function isDuplicateSlug(error: unknown): boolean {
  const message = errorMessage(error, '');
  return /restaurants_slug_key|duplicate key[^\n]*slug|slug[^\n]*(?:already (?:taken|exists)|duplicate)/i.test(message);
}
