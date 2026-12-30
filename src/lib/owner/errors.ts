export function errorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string' && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

// Database rules an owner can hit while editing, in words they can act on.
const ownerMessages: [RegExp, string][] = [
  [/^Assign a package before activating dishes/, 'Your restaurant does not have a package yet. Contact Daavaro to choose one, then add your dishes.'],
  [/^(Package|Demo access) capacity reached/, 'You have reached the dish or 3D limit of your package. Hide or archive a dish, or contact Daavaro for a bigger package.'],
  [/^A verified current subscription is required to publish/, 'Your menu can go live once Daavaro has confirmed your package payment. Contact Daavaro if you have already paid.'],
  [/^Listing is on platform hold/, 'Daavaro has put this dish on hold, so it cannot be shown to guests. Contact Daavaro to have it reviewed.'],
  [/violates [\w-]+ constraint/, 'Some of these details could not be saved. Check them and try again.'],
];

export function ownerMessage(message: string): string {
  return ownerMessages.find(([pattern]) => pattern.test(message))?.[1] ?? message;
}

export function isMissingRpc(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'PGRST202';
}

export function isDuplicateSlug(error: unknown): boolean {
  const message = errorMessage(error, '');
  return /restaurants_slug_key|duplicate key[^\n]*slug|slug[^\n]*(?:already (?:taken|exists)|duplicate)/i.test(message);
}
