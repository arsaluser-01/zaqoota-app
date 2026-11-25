import { menuImportLimits, parsePages, type ImportPage } from '../../supabase/functions/_shared/menuImport';

const maxFileBytes = 12000000;

export async function validateMenuFiles(files: File[]) {
  if (!files.length || files.length > menuImportLimits.pages || files.some(file => !file.size || file.size > maxFileBytes) ||
    files.reduce((total, file) => total + file.size, 0) > 24000000) throw new Error('Select up to four files (12 MB each, 24 MB total).');
  const kinds = await Promise.all(files.map(async file => {
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const head = String.fromCharCode(...bytes);
    if (head.startsWith('%PDF-') && (!file.type || file.type === 'application/pdf')) return 'pdf';
    if ((bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 && (!file.type || file.type === 'image/jpeg')) ||
      (head.startsWith('\x89PNG\r\n\x1a\n') && (!file.type || file.type === 'image/png')) ||
      (head.startsWith('RIFF') && head.slice(8) === 'WEBP' && (!file.type || file.type === 'image/webp'))) return 'image';
    throw new Error('Use a JPEG, PNG, WebP or PDF menu.');
  }));
  if (kinds.includes('pdf') && kinds.length !== 1) throw new Error('Choose one PDF or up to four photographs.');
  return kinds[0];
}

export function usablePdfText(text: string) {
  return text.replace(/\s/g, '').length >= 32 && /\p{Nd}/u.test(text);
}

async function canvasPage(canvas: HTMLCanvasElement): Promise<ImportPage> {
  for (const quality of [0.8, 0.6, 0.4]) {
    const jpeg = canvas.toDataURL('image/jpeg', quality).split(',')[1];
    if (jpeg && jpeg.length <= Math.ceil(menuImportLimits.jpeg / 3) * 4) return { jpeg };
  }
  throw new Error('A menu image could not be compressed within the upload limit.');
}

function canvasFor(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(width));
  canvas.height = Math.max(1, Math.floor(height));
  return canvas;
}

async function imagePage(file: File) {
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, menuImportLimits.dimension / Math.max(image.width, image.height));
    const canvas = canvasFor(image.width * scale, image.height * scale);
    const context = canvas.getContext('2d', { alpha: false })!;
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await canvasPage(canvas);
  } finally { image.close(); }
}

async function pdfPages(file: File, onPage: (current: number, total: number) => void) {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false, maxImageSize: 16000000 });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > menuImportLimits.pages) throw new Error('Split this PDF into files of up to four pages.');
    const output: ImportPage[] = [];
    for (let index = 1; index <= pdf.numPages; index++) {
      onPage(index, pdf.numPages);
      const page = await pdf.getPage(index);
      const content = await page.getTextContent();
      const text = content.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('').trim();
      if (usablePdfText(text)) output.push({ text });
      else {
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: menuImportLimits.dimension / Math.max(base.width, base.height) });
        const canvas = canvasFor(viewport.width, viewport.height);
        await page.render({ canvas, viewport }).promise;
        output.push(await canvasPage(canvas));
      }
      page.cleanup();
    }
    return output;
  } finally { await task.destroy(); }
}

export async function prepareMenuFiles(files: File[], onPage: (current: number, total: number) => void) {
  const kind = await validateMenuFiles(files);
  if (kind === 'pdf') return parsePages(await pdfPages(files[0], onPage));
  const pages: ImportPage[] = [];
  for (const [index, file] of files.entries()) {
    onPage(index + 1, files.length);
    pages.push(await imagePage(file));
  }
  return parsePages(pages);
}
