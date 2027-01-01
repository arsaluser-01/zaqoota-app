export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface PhotoValidationResult {
  valid: boolean;
  error?: string;
  extension?: 'jpg' | 'png' | 'webp';
  mimeType?: string;
}

/**
 * Validates photo file type (JPG, PNG, WebP) and size (<= 5 MB).
 */
export function validatePhotoFile(file: File): PhotoValidationResult {
  if (!file) {
    return { valid: false, error: 'No file selected.' };
  }

  if (file.size === 0) return { valid: false, error: 'Photo file is empty.' };

  // Size validation: max 5 MB
  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    const sizeInMb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `Photo exceeds the 5 MB maximum size limit (${sizeInMb} MB selected). Please choose a smaller image.`,
    };
  }

  // File extension extraction
  const rawExt = (file.name.split('.').pop() || '').toLowerCase();
  let normalizedExt: 'jpg' | 'png' | 'webp' | null = null;
  if (rawExt === 'jpg' || rawExt === 'jpeg') {
    normalizedExt = 'jpg';
  } else if (rawExt === 'png') {
    normalizedExt = 'png';
  } else if (rawExt === 'webp') {
    normalizedExt = 'webp';
  }

  // MIME type check
  const mime = (file.type || '').toLowerCase();
  const validMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

  if (!normalizedExt && file.name.includes('.')) {
    return { valid: false, error: 'Unsupported image extension.' };
  }

  if (!normalizedExt && !validMimes.includes(mime)) {
    return {
      valid: false,
      error: 'Invalid file format. Only JPG, PNG, and WebP images are allowed.',
    };
  }

  if (!normalizedExt) {
    if (mime.includes('png')) normalizedExt = 'png';
    else if (mime.includes('webp')) normalizedExt = 'webp';
    else normalizedExt = 'jpg';
  }

  if (mime && !validMimes.includes(mime)) {
    return { valid: false, error: 'Invalid image MIME type.' };
  }
  const expectedMime = normalizedExt === 'jpg' ? ['image/jpeg', 'image/jpg'] : [`image/${normalizedExt}`];
  if (mime && !expectedMime.includes(mime)) {
    return { valid: false, error: 'Image extension and MIME type do not match.' };
  }

  const mimeType = normalizedExt === 'jpg' ? 'image/jpeg' : `image/${normalizedExt}`;

  return {
    valid: true,
    extension: normalizedExt,
    mimeType,
  };
}

export const MAX_MODEL_SIZE_BYTES = 50 * 1024 * 1024;

export function validateModelFile(file: File | null | undefined, extension: 'glb' | 'usdz'): string | null {
  if (!file) return `A ${extension.toUpperCase()} model file is required.`;
  if (!file.name.toLowerCase().endsWith(`.${extension}`)) return `Model file must have a .${extension} extension.`;
  if (file.size === 0) return 'Model file is empty.';
  if (file.size > MAX_MODEL_SIZE_BYTES) return `Model file exceeds the 50 MB limit.`;
  return null;
}

/** The site's security policy blocks the KTX2 texture decoder, so these models would not open for guests. */
export async function unsupportedTextureError(file: File): Promise<string | null> {
  const start = new DataView(await file.slice(0, 20).arrayBuffer());
  if (start.byteLength < 20) return null;
  const description = await file.slice(20, 20 + start.getUint32(12, true)).text();
  return description.includes('KHR_texture_basisu')
    ? 'This model uses KTX2 textures, which phones cannot open here. Export it again with JPG, PNG or WebP textures.' : null;
}
