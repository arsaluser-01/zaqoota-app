import { describe, expect, it } from 'vitest';
import { unsupportedTextureError, validatePhotoFile, validateModelFile, MAX_MODEL_SIZE_BYTES, MAX_PHOTO_SIZE_BYTES } from './uploadValidation';

describe('upload validation', () => {
  it('accepts supported images and normalizes JPEG', () => {
    expect(validatePhotoFile(new File(['photo'], 'food.JPEG', { type: 'image/jpeg' })))
      .toMatchObject({ valid: true, extension: 'jpg', mimeType: 'image/jpeg' });
  });
  it('rejects empty images', () => expect(validatePhotoFile(new File([], 'food.jpg')).valid).toBe(false));
  it('rejects unsupported extensions even with an image MIME type', () => {
    expect(validatePhotoFile(new File(['photo'], 'food.exe', { type: 'image/png' })).valid).toBe(false);
  });
  it('rejects mismatched or unsupported MIME types', () => {
    for (const type of ['text/html', 'image/png']) {
      expect(validatePhotoFile(new File(['photo'], 'food.jpg', { type })).valid).toBe(false);
    }
  });
  it('enforces the photo limit without rejecting the exact limit', () => {
    expect(validatePhotoFile(new File([new Uint8Array(MAX_PHOTO_SIZE_BYTES)], 'food.webp')).valid).toBe(true);
    expect(validatePhotoFile(new File([new Uint8Array(MAX_PHOTO_SIZE_BYTES + 1)], 'food.webp')).valid).toBe(false);
  });
  it('allows an empty browser MIME type when the extension is supported', () => {
    expect(validatePhotoFile(new File(['photo'], 'food.png')).valid).toBe(true);
  });
  it('validates required model files, empty files, and model extensions', () => {
    expect(validateModelFile(null, 'glb')).not.toBeNull();
    expect(validateModelFile(new File([], 'dish.glb'), 'glb')).not.toBeNull();
    expect(validateModelFile(new File(['model'], 'dish.usdz'), 'glb')).not.toBeNull();
    expect(validateModelFile(new File(['model'], 'dish.GLB'), 'glb')).toBeNull();
  });
  it('refuses 3D files with KTX2 textures, which the website cannot open', async () => {
    const glb = (json: string) => {
      const head = new DataView(new ArrayBuffer(20));
      head.setUint32(12, json.length, true);
      return new File([head, json, 'KHR_texture_basisu in image data'], 'dish.glb');
    };
    expect(await unsupportedTextureError(glb('{"extensionsUsed":["KHR_texture_basisu"]}'))).toMatch(/KTX2/);
    expect(await unsupportedTextureError(glb('{"extensionsUsed":["KHR_draco_mesh_compression"]}'))).toBeNull();
    expect(await unsupportedTextureError(new File(['model'], 'dish.glb'))).toBeNull();
  });
  it('enforces the same model limit at every entry point', () => {
    expect(validateModelFile(new File([new Uint8Array(MAX_MODEL_SIZE_BYTES)], 'dish.usdz'), 'usdz')).toBeNull();
    expect(validateModelFile(new File([new Uint8Array(MAX_MODEL_SIZE_BYTES + 1)], 'dish.glb'), 'glb')).not.toBeNull();
  });
});
