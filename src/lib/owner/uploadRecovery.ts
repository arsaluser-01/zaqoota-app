// File identity scopes retries to the current browser/editor session without persisting credentials.
const uploads = new WeakMap<File, Map<string, Promise<unknown>>>();

export async function reuseSuccessfulUpload<T extends { error: string | null }>(
  file: File, scope: string, upload: () => Promise<T>,
): Promise<T> {
  let entries = uploads.get(file);
  if (!entries) { entries = new Map(); uploads.set(file, entries); }
  const previous = entries.get(scope);
  if (previous) return previous as Promise<T>;
  const attempt = Promise.resolve().then(upload);
  entries.set(scope, attempt);
  try {
    const result = await attempt;
    if (result.error) entries.delete(scope);
    return result;
  } catch (error) {
    entries.delete(scope);
    throw error;
  }
}
