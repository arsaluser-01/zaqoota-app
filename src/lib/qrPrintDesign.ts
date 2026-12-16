import QRCode from 'qrcode';

export type QrPrintFormat = 'card' | 'stand';
type Design = { restaurant: string; table: string; url: string; format: QrPrintFormat; logo?: CanvasImageSource | null; };
const paper = { width: 210, height: 297 };
const point = (mm: number) => (mm * 72 / 25.4).toFixed(3);
const ink = '#152e2b', amber = '#f6c66a', cream = '#f8f3e8';

export function qrPrintLayout(format: QrPrintFormat) {
  return format === 'stand'
    ? { x: 58, y: 20, width: 94, height: 257, face: 100, foldAt: [12,112,212] }
    : { x: 60, y: 84, width: 90, height: 112, face: 112, foldAt: [] };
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
  const pitch = size / (n + 8);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x,y,size,size);
  ctx.fillStyle = '#0a1615';
  for (let row=0;row<n;row++) for (let col=0;col<n;col++) {
    if (code.modules.get(row,col)) ctx.fillRect(x+(col+4)*pitch,y+(row+4)*pitch,pitch+.012,pitch+.012);
  }
}

function drawFace(ctx: CanvasRenderingContext2D, d: Design, code: ReturnType<typeof QRCode.create>, w: number, h: number) {
  ctx.fillStyle = cream;
  ctx.fillRect(0,0,w,h);
  ctx.fillStyle = ink;
  ctx.fillRect(0,0,w,24);
  ctx.fillStyle = amber;
  ctx.fillRect(0,24,w,1);
  let nameCenter = w/2;
  let nameWidth = w-12;
  if (d.logo instanceof HTMLImageElement && d.logo.naturalWidth && d.logo.naturalHeight) {
    const ratio = Math.min(14/d.logo.naturalWidth, 14/d.logo.naturalHeight);
    const lw=d.logo.naturalWidth*ratio, lh=d.logo.naturalHeight*ratio;
    ctx.fillStyle='#ffffff';ctx.fillRect(5,4,16,16);
    ctx.drawImage(d.logo, 13-lw/2, 12-lh/2, lw, lh);
    nameCenter = (26+w-6)/2;
    nameWidth = w-32;
  }
  text(ctx,d.restaurant,nameCenter,12,nameWidth,5.3,'#fff9ee',800,2);
  text(ctx,'Scan for the menu',w/2,34,w-12,5.2,ink,800);
  text(ctx,/^table\s/i.test(d.table) ? d.table : `Table ${d.table}`,w/2,42.5,w-12,3.9,ink,700);
  drawQr(ctx,code,(w-44)/2,47,44);
  text(ctx,'Powered by FoodLantern',w/2,h-4.7,w-10,2.7,'#455b51');
}

export function renderQrPrint(d: Design, dpi = 100): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const scale = dpi / 25.4;
  canvas.width = Math.round(paper.width*scale);
  canvas.height = Math.round(paper.height*scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Print design rendering unavailable');
  ctx.scale(canvas.width/paper.width, canvas.height/paper.height);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,paper.width,paper.height);
  const l = qrPrintLayout(d.format);
  const code = QRCode.create(d.url,{errorCorrectionLevel:'M'});
  const face = (y: number, rotate = false) => {
    ctx.save();
    ctx.translate(l.x+(rotate ? l.width : 0),l.y+y+(rotate ? l.face : 0));
    if (rotate) ctx.rotate(Math.PI);
    drawFace(ctx,d,code,l.width,l.face);
    ctx.restore();
  };
  text(ctx,d.format==='stand' ? 'TABLE STAND • A4 • PRINT AT ACTUAL SIZE' : 'TABLE CARD • A4 • PRINT AT ACTUAL SIZE',105,11,185,3.1,ink,700);
  if (d.format === 'stand') {
    face(12,true);
    face(112);
    text(ctx,'JOIN TAB · tape to the underside of the base',105,26,86,2.8,ink,600);
    text(ctx,'BASE',105,250,84,3.6,ink,700);
    text(ctx,'Fold at each dashed line. Join the tab to the base.',105,257,87,2.8,ink,500);
    for (const at of l.foldAt) {
      ctx.strokeStyle=at === 112 ? amber : '#344842';ctx.lineWidth=.26;ctx.setLineDash([1.4,1.0]);
      ctx.beginPath();ctx.moveTo(l.x,l.y+at);ctx.lineTo(l.x+l.width,l.y+at);ctx.stroke();ctx.setLineDash([]);
    }
    text(ctx,'Cut the solid outline. Fold the dashed lines. Test both codes before printing a batch.',105,286,195,2.9,ink,500);
  } else {
    face(0);
    text(ctx,'Cut the solid outline to fit a 90 × 112 mm card holder.',105,205,185,3.2,ink,600);
    text(ctx,'Scan a printed sample before printing a batch.',105,213,185,2.9,ink,500);
  }
  ctx.strokeStyle=ink;
  ctx.lineWidth=.26;
  ctx.strokeRect(l.x,l.y,l.width,l.height);
  return canvas;
}

export async function qrPrintPdf(canvas: HTMLCanvasElement): Promise<Blob> {
  // A single-page A4 PDF; encode the rendered artwork once and give the printer real dimensions.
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
  const w=point(paper.width), h=point(paper.height);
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

export function qrPrintFilename(code: string, table: string, format: QrPrintFormat) {
  const slug = (value: string, fallback: string) => value.trim().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,64) || fallback;
  return `${slug(code,'restaurant')}-table-${slug(table,'qr')}-${format}-a4.pdf`;
}
