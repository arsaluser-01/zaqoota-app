import { useEffect, useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import daavaroLogoUrl from '../../assets/daavaro-y2h-print.svg?inline';
import { getLogoUrl } from '../../lib/supabase';
import type { OwnerRestaurant } from '../../types/owner';
import { buildPublicMenuUrl } from '../../lib/publicMenuUrl';
import { qrPrintFilename, qrPrintLayout, qrPrintPdf, renderQrPrint, type QrPrintFormat, type QrPrintLanguage } from '../../lib/qrPrintDesign';

const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-current/25 px-3 py-2 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C5A059] disabled:opacity-50';
const formats: { id: QrPrintFormat; name: string; note: string }[] = [
  { id:'card',name:'Table card',note:'One face for a table card holder.' },
  { id:'stand',name:'Foldable stand',note:'Two scannable faces. Fold and tape the tab to the base.' },
];

export function OwnerQrPrintDesigns({ restaurant, initialTable }: { restaurant: OwnerRestaurant; initialTable: string }) {
  const [tableInput,setTableInput] = useState(initialTable.slice(0,64));
  const [brand,setBrand] = useState<HTMLImageElement | null>(null);
  const [brandFailed,setBrandFailed] = useState(false);
  const [format,setFormat] = useState<QrPrintFormat>('card');
  const [language,setLanguage] = useState<QrPrintLanguage>('english');
  const [logoResult,setLogoResult] = useState<{ source: string; image: HTMLImageElement | null }>();
  const [preview,setPreview] = useState<{ key: string; image: string | null }>();
  const [exporting,setExporting] = useState(false);
  const [message,setMessage] = useState('');
  const table = tableInput.trim();
  const logoSource = getLogoUrl(restaurant.logo_path) ?? '';
  const waitingForLogo = !!logoSource && logoResult?.source !== logoSource;
  const image = logoResult?.source === logoSource ? logoResult.image : null;
  const design = useMemo(() => ({
    restaurant: restaurant.name, table, url: buildPublicMenuUrl(restaurant.public_code, table), format, language, logo: image, brand,
  }), [restaurant.name,restaurant.public_code,table,format,language,image,brand]);
  const key = JSON.stringify([design.url, design.restaurant, format, language, image ? logoSource : '', waitingForLogo, !!brand]);
  const currentPreview = preview?.key === key ? preview : undefined;

  useEffect(() => {
    const logo = new Image();
    logo.onload = () => setBrand(logo);
    logo.onerror = () => setBrandFailed(true);
    logo.src = daavaroLogoUrl;
    return () => { logo.onload = null; logo.onerror = null; };
  }, []);

  useEffect(() => {
    if (!logoSource) return;
    const logo = new Image();
    let done = false;
    const complete = (image: HTMLImageElement | null) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      setLogoResult({ source: logoSource, image });
    };
    const timer = window.setTimeout(() => complete(null), 5000);
    logo.crossOrigin = 'anonymous';
    logo.onload = () => complete(logo);
    logo.onerror = () => complete(null);
    logo.src = logoSource;
    return () => { done = true; window.clearTimeout(timer); logo.onload = null; logo.onerror = null; };
  }, [logoSource]);

  useEffect(() => {
    if (!table || waitingForLogo || !brand) return;
    const timer = window.setTimeout(() => {
      try { setPreview({ key,image:renderQrPrint({ ...design, brand }).toDataURL('image/png') }); }
      catch { setPreview({ key,image:null }); }
    }, 100);
    return () => window.clearTimeout(timer);
  }, [design,key,table,waitingForLogo,brand]);

  async function download() {
    if (exporting || !table || !currentPreview?.image || waitingForLogo || !brand) return;
    setExporting(true);
    setMessage('');
    try {
      const pdf = await qrPrintPdf(renderQrPrint({ ...design, brand }, 300), format);
      const href = URL.createObjectURL(pdf);
      const link = document.createElement('a');
      link.href = href;
      link.download = qrPrintFilename(restaurant.public_code, table, format, language);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(href), 30000);
      setMessage('PDF prepared. Print one at actual size and scan it before making copies.');
    } catch { setMessage('Could not prepare this PDF. Try downloading again.'); }
    finally { setExporting(false); }
  }

  return <section id="owner-qr-print-designs" aria-labelledby="qr-print-heading" className="space-y-4 rounded-3xl border border-current/15 p-4 sm:p-6">
    <div className="flex items-start gap-3">
      <Printer className="mt-1 size-5 shrink-0" aria-hidden="true" />
      <div><h2 id="qr-print-heading" className="font-heading text-xl font-extrabold">Print designs</h2>
      <p className="text-sm">Ready-to-print table cards and foldable stands, with your restaurant branding and the Daavaro endorsement.</p></div>
    </div>
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,.8fr)]">
      <div className="space-y-4">
        <label className="block text-sm font-semibold">Table label
          <input value={tableInput} maxLength={64} disabled={exporting}
            onChange={event=>{setTableInput(event.target.value);setMessage('');}}
            className="mt-1 block min-h-11 w-full rounded-xl border border-current/25 px-3 text-sm" placeholder="Example: 4 or Patio 2" />
        </label>
        <p className="text-xs">Use the exact label of an existing table.</p>
        <label className="block text-sm font-semibold">Print language
          <select value={language} disabled={exporting}
            onChange={event=>{setLanguage(event.target.value as QrPrintLanguage);setMessage('');}}
            className="mt-1 block min-h-11 w-full rounded-xl border border-current/25 bg-transparent px-3 text-sm">
            <option value="english">English only</option>
            <option value="bilingual">English + Urdu</option>
          </select>
        </label>
        <p className="text-xs">Applies to both print designs. Restaurant name and the QR destination remain unchanged.</p>
        <fieldset disabled={exporting} className="space-y-1.5">
          <legend className="mb-1 text-sm font-semibold">Choose a design</legend>
          {formats.map(f => <label className={`flex min-h-11 cursor-pointer items-start gap-2 rounded-xl border p-3 ${format===f.id?'border-[#97600F] bg-[#F6C66A]/15':'border-current/20'}`} key={f.id}>
            <input className="mt-1" name="owner-qr-format" type="radio" checked={format===f.id} value={f.id}
              onChange={()=>{setFormat(f.id);setMessage('');}}/>
            <span className="min-w-0"><strong className="block text-sm">{f.name}</strong><span className="block text-xs">{qrPrintLayout(f.id).width} × {qrPrintLayout(f.id).height} mm{f.id==='stand'?' unfolded':''}. {f.note}</span></span>
          </label>)}
        </fieldset>
        {brandFailed && <p role="alert" className="text-sm">The Daavaro artwork could not load. Refresh this page before exporting.</p>}
        {logoSource && !waitingForLogo && !image && <p className="text-xs">Your logo couldn’t be loaded. The design uses your restaurant name instead.</p>}
        {restaurant.is_published === false && <p className="text-xs">This restaurant’s menu isn’t published. Publish it and test the link before printing.</p>}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={()=>void download()} disabled={!table||!currentPreview?.image||exporting||!brand} className={button+' bg-[#152E2B] text-white dark:bg-[#F6C66A] dark:text-[#152E2B]'}>
            <Download className="size-4" aria-hidden="true" /> {exporting?'Preparing PDF…':'Download PDF'}
          </button>
          {table && <a href={design.url} target="_blank" rel="noopener noreferrer" className={button}>Test table link</a>}
        </div>
        <p className="text-xs">Print at “Actual size” or 100%, not “Fit to page.” If using larger paper, trim to the design edges. For the stand, fold on the dashed lines and tape the tab under the base.</p>
        {message && <p role="status" className="text-sm">{message}</p>}
      </div>
      <div className="rounded-2xl border border-current/15 bg-current/5 p-3 text-center" aria-label="Print design preview">
        {currentPreview?.image ? <img src={currentPreview.image} className="mx-auto max-h-[29rem] max-w-full object-contain shadow-sm"
          alt={`${format==='card'?'Table card':'Two-sided table stand'} print layout for ${restaurant.name}, table ${table}, ${language==='bilingual'?'English and Urdu':'English only'}`}/>
          : <p role="status" className="p-6 text-sm">{!table?'Enter a table label to preview the design.':brandFailed?'Brand artwork unavailable.':currentPreview?'Could not generate a preview for this design.':'Preparing print preview…'}</p>}
      </div>
    </div>
  </section>;
}
