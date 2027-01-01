const maximumEdge = 1600;

/**
 * Makes a smaller WebP copy of a photo before upload, so menus load quickly on phone data.
 * The original is used whenever the browser cannot do that, or the copy would not be smaller.
 */
export async function shrinkPhoto(file: File): Promise<File> {
  try {
    const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, maximumEdge / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const encode = (type: string) => new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, 0.82));
    let copy = await encode('image/webp');
    // Some browsers cannot write WebP and return PNG instead. JPEG has no transparency, so only photos that were JPEG use it.
    if (copy?.type !== 'image/webp') copy = file.type === 'image/jpeg' ? await encode('image/jpeg') : null;
    if (!copy || copy.size >= file.size) return file;
    const extension = copy.type === 'image/webp' ? 'webp' : 'jpg';
    return new File([copy], `${file.name.replace(/\.[^.]*$/, '') || 'photo'}.${extension}`, { type: copy.type });
  } catch {
    return file;
  }
}
