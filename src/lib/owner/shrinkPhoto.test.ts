import { afterEach, expect, it, vi } from 'vitest';
import { shrinkPhoto } from './shrinkPhoto';

function browser(width: number, height: number, encoded: (type: string) => Blob) {
  const canvas = { width: 0, height: 0, getContext: () => ({ drawImage: vi.fn() }),
    toBlob: (done: (blob: Blob) => void, type: string) => done(encoded(type)) };
  vi.stubGlobal('createImageBitmap', async () => ({ width, height, close: vi.fn() }));
  vi.stubGlobal('document', { createElement: () => canvas });
  return canvas;
}
afterEach(() => vi.unstubAllGlobals());
const photo = (type = 'image/jpeg', name = 'dish.photo.jpg') => new File(['x'.repeat(1000)], name, { type });
const blob = (type: string, size = 100) => new Blob(['x'.repeat(size)], { type });

it('scales a large photo to 1600 pixels and saves it as WebP', async () => {
  const canvas = browser(4000, 3000, type => blob(type));
  const result = await shrinkPhoto(photo());
  expect([canvas.width, canvas.height]).toEqual([1600, 1200]);
  expect([result.name, result.type, result.size]).toEqual(['dish.photo.webp', 'image/webp', 100]);
});

it('never enlarges, and keeps the original when the copy is not smaller', async () => {
  const canvas = browser(300, 200, type => blob(type, 2000));
  const original = photo();
  expect(await shrinkPhoto(original)).toBe(original);
  expect(canvas.width).toBe(300);
});

it('without WebP support, uses JPEG for photos but keeps a transparent PNG', async () => {
  browser(2000, 2000, type => blob(type === 'image/webp' ? 'image/png' : type));
  expect((await shrinkPhoto(photo())).type).toBe('image/jpeg');
  const logo = photo('image/png', 'logo.png');
  expect(await shrinkPhoto(logo)).toBe(logo);
});

it('keeps the original when the browser cannot read it', async () => {
  vi.stubGlobal('createImageBitmap', async () => { throw new Error('unsupported'); });
  const original = photo();
  expect(await shrinkPhoto(original)).toBe(original);
});
