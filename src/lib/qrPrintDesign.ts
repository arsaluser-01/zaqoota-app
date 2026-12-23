import QRCode from 'qrcode';

export type QrPrintFormat = 'card' | 'stand';
export type QrPrintLanguage = 'english' | 'bilingual';
type Design = { restaurant: string; table: string; url: string; format: QrPrintFormat; language: QrPrintLanguage; logo?: HTMLImageElement | null; brand: HTMLImageElement; };
const point = (mm: number) => (mm * 72 / 25.4).toFixed(3);
const ink = '#152e2b', amber = '#f6c66a', cream = '#f8f3e8';

export function qrPrintLayout(format: QrPrintFormat) {
  return format === 'stand'
    ? { width: 94, height: 257, face: 100, foldAt: [12,112,212] }
    : { width: 90, height: 112, face: 112, foldAt: [] };
}

function text(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, width: number,
  fontSize: number, color: string, weight = 600, lines = 1) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  const font = (n: number) => `${weight} ${n}px system-ui, Arial, sans-serif`;
  let size = fontSize;
  ctx.font = font(size);
  if (lines > 1 && ctx.measureText(value).width > width) {
    const words = value.split(/\s+/);
    if (words.length > 1) {
      let split = 1, best = Infinity;
      for (let i=1;i<words.length;i++) {
        const first = ctx.measureText(words.slice(0,i).join(' ')).width;
        const second = ctx.measureText(words.slice(i).join(' ')).width;
        if (Math.max(first,second) < best) { split = i; best = Math.max(first,second); }
      }
      if (best < ctx.measureText(value).width) {
        size = Math.max(2.9, Math.min(size, size * width / best));
        ctx.font = font(size);
        ctx.fillText(words.slice(0,split).join(' '), x, y - size * .55, width);
        ctx.fillText(words.slice(split).join(' '), x, y + size * .55, width);
        return;
      }
    }
  }
  while (ctx.measureText(value).width > width && size > 2.8) { size -= .25; ctx.font = font(size); }
  ctx.fillText(value, x, y, width);
}

function drawQr(ctx: CanvasRenderingContext2D, code: ReturnType<typeof QRCode.create>, x: number, y: number, size: number) {
  const n = code.modules.size;
  // Build one exact pixel per module, then scale without interpolation. The
  // four-module quiet zone is included on every edge, with no logo overlay.
  const bitmap = document.createElement('canvas');
  bitmap.width = bitmap.height = n + 8;
  const pixels = bitmap.getContext('2d');
  if (!pixels) throw new Error('QR rendering unavailable');
  pixels.fillStyle = '#ffffff';
  pixels.fillRect(0,0,n+8,n+8);
  pixels.fillStyle = '#000000';
  for (let row=0;row<n;row++) for (let col=0;col<n;col++) {
    if (code.modules.get(row,col)) pixels.fillRect(col+4,row+4,1,1);
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bitmap,x,y,size,size);
  ctx.restore();
}

// The endorsement is a small, separate lockup; the restaurant is always the primary identity.
export function qrPrintLanguageCopy(language: QrPrintLanguage) {
  return language === 'bilingual'
    ? { subtitle: 'مینو دیکھنے کے لیے اسکین کریں', direction: 'rtl' as const }
    : { subtitle: 'Explore our digital menu', direction: 'ltr' as const };
}

export function qrPrintFaceLayout(height: number) {
  const card = height > 100;
  const header = card ? 24 : 21;
  const cta = card ? 31 : 28;
  const labelY = cta+12;
  const qrSize = card ? 49 : 44;
  return {header, cta, labelY, qrSize, qrY: labelY+5, footerY: height-6};
}

function drawFace(ctx: CanvasRenderingContext2D, d: Design, code: ReturnType<typeof QRCode.create>, w: number, h: number) {
  const {header, cta, labelY, qrSize, qrY, footerY} = qrPrintFaceLayout(h);
  ctx.fillStyle = cream;
  ctx.fillRect(0,0,w,h);
  ctx.fillStyle = ink;
  ctx.fillRect(0,0,w,header);
  ctx.fillStyle = amber;
  ctx.fillRect(0,header,w,.8);
  let nameCenter = w/2;
  let nameWidth = w-12;
  if (d.logo?.naturalWidth && d.logo.naturalHeight) {
    const ratio = Math.min(14/d.logo.naturalWidth, 14/d.logo.naturalHeight);
    const lw=d.logo.naturalWidth*ratio, lh=d.logo.naturalHeight*ratio;
    const cy = header/2;
    ctx.fillStyle='#ffffff';ctx.fillRect(5,cy-8,16,16);
    ctx.drawImage(d.logo, 13-lw/2, cy-lh/2, lw, lh);
    nameCenter = (26+w-6)/2;
    nameWidth = w-32;
  }
  text(ctx,d.restaurant,nameCenter,header/2,nameWidth,6.0,'#fff9ee',800,2);
  text(ctx,'Scan to view menu',w/2,cta,w-12,5.1,ink,800);
  const subtitle = qrPrintLanguageCopy(d.language);
  // Keep direction limited to the subtitle so table labels and the logo stay stable.
  ctx.save();
  ctx.direction = subtitle.direction;
  text(ctx,subtitle.subtitle,w/2,cta+6,w-12,d.language==='bilingual'?3.5:3.2,ink,d.language==='bilingual'?600:500);
  ctx.restore();
  const label = /^table\s/i.test(d.table) ? d.table : `Table ${d.table}`;
  ctx.fillStyle = amber;
  ctx.beginPath();
  ctx.roundRect(10,labelY-3.7,w-20,7.4,3.7);
  ctx.fill();
  text(ctx,label,w/2,labelY,w-24,4.2,ink,750);
  drawQr(ctx,code,(w-qrSize)/2,qrY,qrSize);
  // Use the exact approved Daavaro Y2H logo asset, not a retyped wordmark.
  const brandWidth=29;
  const brandHeight=brandWidth*d.brand.naturalHeight/d.brand.naturalWidth;
  text(ctx,'Powered by',w/2-16,footerY,21,2.8,'#455b51',500);
  ctx.drawImage(d.brand,w/2-3,footerY-brandHeight/2,brandWidth,brandHeight);
}
export function renderQrPrint(d: Design, dpi = 100): HTMLCanvasElement {
  if (!d.brand.naturalWidth || !d.brand.naturalHeight) throw new Error('Brand artwork unavailable');
  const canvas = document.createElement('canvas');
  const l = qrPrintLayout(d.format);
  const scale = dpi / 25.4;
  canvas.width = Math.round(l.width*scale);
  canvas.height = Math.round(l.height*scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Print design rendering unavailable');
  ctx.scale(canvas.width/l.width, canvas.height/l.height);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,l.width,l.height);
  const code = QRCode.create(d.url,{errorCorrectionLevel:'M'});
  const face = (y: number, rotate = false) => {
    ctx.save();
    ctx.translate(rotate ? l.width : 0,y+(rotate ? l.face : 0));
    if (rotate) ctx.rotate(Math.PI);
    drawFace(ctx,d,code,l.width,l.face);
    ctx.restore();
  };
  if (d.format === 'stand') {
    face(12,true);
    face(112);
    text(ctx,'JOIN TAB · tape to the underside of the base',l.width/2,6,86,2.8,ink,600);
    text(ctx,'BASE',l.width/2,230,84,3.6,ink,700);
    text(ctx,'Fold at each dashed line. Join the tab to the base.',l.width/2,237,87,2.8,ink,500);
    for (const at of l.foldAt) {
      ctx.strokeStyle=at === 112 ? amber : '#344842';ctx.lineWidth=.26;ctx.setLineDash([1.4,1.0]);
      ctx.beginPath();ctx.moveTo(0,at);ctx.lineTo(l.width,at);ctx.stroke();ctx.setLineDash([]);
    }
  } else {
    face(0);
  }
  return canvas;
}

export async function qrPrintPdf(canvas: HTMLCanvasElement, format: QrPrintFormat): Promise<Blob> {
  // Match the PDF page to the physical design instead of adding a paper surround.
  const jpeg = await new Promise<Blob>((resolve,reject)=>canvas.toBlob(
    blob=>blob?resolve(blob):reject(new Error('Could not encode print design')), 'image/jpeg', .985));
  const picture = new Uint8Array(await jpeg.arrayBuffer());
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [0];
  let length = 0;
  const append = (s: string | Uint8Array) => {
    const bytes = typeof s === 'string' ? encoder.encode(s) : s;
    parts.push(bytes); length += bytes.byteLength;
  };
  const layout = qrPrintLayout(format);
  const w=point(layout.width), h=point(layout.height);
  const obj=(id: number, body: string, stream?: Uint8Array) => {
    offsets[id]=length;
    append(`${id} 0 obj\n${body}\n`);
    if (stream) { append('stream\n'); append(stream); append('\nendstream\n'); }
    append('endobj\n');
  };
  append('%PDF-1.4\n');
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Card 4 0 R >> >> /Contents 5 0 R >>`);
  obj(4,`<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${picture.byteLength} >>`,picture);
  const commands=encoder.encode(`q ${w} 0 0 ${h} 0 0 cm /Card Do Q\n`);
  obj(5,`<< /Length ${commands.byteLength} >>`,commands);
  const xref=length;
  append('xref\n0 6\n0000000000 65535 f \n');
  for(let i=1;i<6;i++)append(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
  append(`trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(length);
  let pos=0;
  for(const part of parts){out.set(part,pos);pos+=part.byteLength;}
  return new Blob([out.buffer],{type:'application/pdf'});
}

export function qrPrintFilename(code: string, table: string, format: QrPrintFormat, language?: QrPrintLanguage) {
  const slug = (value: string, fallback: string) => value.trim().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,64) || fallback;
  return `${slug(code,'restaurant')}-table-${slug(table,'qr')}-${format}${language ? (language === 'bilingual' ? '-en-ur' : '-en') : ''}.pdf`;
}
