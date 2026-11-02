export const STORAGE_BUCKETS = {
  branding: 'branding', posters: 'posters', photos: 'item-photos', models: 'models',
} as const;

function validateSegment(value: string): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(value)) throw new Error('Invalid storage path segment.');
  return value;
}

export function createAssetPath(restaurantId: string, itemId: string | number | null, extension: string, prefix = ''): string {
  const ext = extension.toLowerCase();
  if (!['jpg', 'jpeg', 'png', 'webp', 'glb', 'usdz'].includes(ext)) throw new Error('Unsupported storage extension.');
  const parts = [validateSegment(restaurantId)];
  if (itemId !== null) parts.push(validateSegment(String(itemId)));
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32);
  parts.push(`${cleanPrefix ? `${cleanPrefix}_` : ''}${crypto.randomUUID()}.${ext}`);
  return parts.join('/');
}

/** Accept relative object paths, optionally prefixed by their own bucket. */
export function normalizeStoragePath(value: string, bucket: string): string {
  let path = value.replace(/^\/+/, '');
  if (path.startsWith(`${bucket}/`)) path = path.slice(bucket.length + 1);
  if (!path || /[:\\?#]/.test(path) || path.split('/').some((part) => !part || part === '.' || part === '..')) {
    throw new Error('Invalid relative storage path.');
  }
  if (Object.values(STORAGE_BUCKETS).some((name) => path.startsWith(`${name}/`))) {
    throw new Error('Storage path belongs to a different bucket.');
  }
  return path;
}
