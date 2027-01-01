import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { copyOwnerMenuLink } from './ownerMenuClipboard';
import { OwnerQrPrintDesigns } from './OwnerQrPrintDesigns';
import { buildPublicMenuUrl, resolvePublicMenuOrigin } from '../../lib/publicMenuUrl';
import { OwnerRestaurant } from '../../types/owner';
import {
  QrCode,
  Download,
  Copy,
  Check,
  Printer,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';

interface OwnerQrSectionProps {
  restaurant: OwnerRestaurant;
}

export const OwnerQrSection: React.FC<OwnerQrSectionProps> = ({ restaurant }) => (
  <RestaurantQrSection key={restaurant.id} restaurant={restaurant} />
);

// A table label belongs to the selected restaurant, not to the dashboard tab.
const RestaurantQrSection: React.FC<OwnerQrSectionProps> = ({ restaurant }) => {
  const [tableInput, setTableInput] = useState<string>('');
  const [qrResult, setQrResult] = useState<{ target: string; image: string | null }>();
  const [copyResult, setCopyResult] = useState<{ url: string; copied: boolean }>();
  const shareLinkInput = React.useRef<HTMLInputElement>(null);
  const [showPrintDesigns, setShowPrintDesigns] = useState(false);
  const [generationAttempt, setGenerationAttempt] = useState(0);

  const origin = resolvePublicMenuOrigin(import.meta.env.VITE_PUBLIC_MENU_ORIGIN);

  // Compute the live public URL (with table parameter if specified)
  const fullPublicUrl = React.useMemo(() => {
    return buildPublicMenuUrl(restaurant.public_code, tableInput);
  }, [origin, restaurant.public_code, tableInput]);

  const currentResult = qrResult?.target === fullPublicUrl ? qrResult : undefined;
  const qrDataUrl = currentResult?.image;
  const isGenerating = currentResult === undefined;
  const currentCopy = copyResult?.url === fullPublicUrl ? copyResult : undefined;
  const copied = currentCopy?.copied === true;

  // Generate a QR only for the currently displayed public URL.
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(fullPublicUrl, {
      width: 512,
      margin: 2,
      color: {
        dark: '#1C2520',
        light: '#FAF8F5',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrResult({ target: fullPublicUrl, image: url });
      })
      .catch((err) => {
        console.error('Failed to generate QR code', err);
        if (active) setQrResult({ target: fullPublicUrl, image: null });
      });

    return () => {
      active = false;
    };
  }, [fullPublicUrl, generationAttempt]);

  const handleCopy = async () => {
    setCopyResult(undefined);
    const copied = await copyOwnerMenuLink(fullPublicUrl, shareLinkInput.current);
    setCopyResult({ url: fullPublicUrl, copied });
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    const tableSuffix = tableInput.trim() ? `-table-${tableInput.trim()}` : '';
    link.download = `${restaurant.public_code}${tableSuffix}-qr.png`;
    link.href = qrDataUrl;
    link.click();
  };

  const handlePrint = () => {
    if (qrDataUrl) window.print();
  };

  return (
    <div className="space-y-6">
      <button
        type="button"
        aria-expanded={showPrintDesigns}
        aria-controls="owner-qr-print-designs"
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-current/25 px-4 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass"
        onClick={() => setShowPrintDesigns(visible => !visible)}
      >
        <Printer className="size-4" aria-hidden="true" />
        {showPrintDesigns ? 'Hide print designs' : 'Print designs'}
      </button>
      {showPrintDesigns && <OwnerQrPrintDesigns restaurant={restaurant} initialTable={tableInput} />}
      {/* Header */}
      <div className="bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border p-5 sm:p-6 rounded-3xl shadow-xs transition-colors">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-olive-deep dark:bg-brass text-paper-base dark:text-night-base flex items-center justify-center">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-ink dark:text-cream font-heading">
              QR Code Generator
            </h2>
            <p className="text-xs text-ink-muted dark:text-cream-muted">
              Truly scannable QR codes for diners to open your digital menu on their phones
            </p>
          </div>
        </div>
      </div>

      {/* Warning Notice: AI Studio run.app temporary URL */}
      <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 sm:p-5 flex items-start gap-3.5 text-xs text-amber-900 dark:text-amber-200">
        <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-sm">
            Stable Menu Address
          </p>
          <p className="leading-relaxed opacity-90">
            QR links use <code className="font-mono font-semibold bg-amber-500/20 px-1 py-0.5 rounded">{origin}</code>, including when this dashboard is opened in a development preview.
            {' '}Scan a sample on your phones and confirm the restaurant and table before printing.
          </p>
        </div>
      </div>

      {/* Main QR Display & Configuration */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        {/* Left: Scannable Code Display */}
        <div className="bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border p-6 rounded-3xl shadow-xs text-center flex flex-col items-center justify-center">
          <div className="p-4 bg-paper-base border border-paper-border rounded-2xl shadow-inner mb-4 w-full max-w-72">
            {isGenerating ? (
              <div className="w-full aspect-square flex flex-col items-center justify-center text-xs text-ink-muted gap-2">
                <div className="w-8 h-8 border-3 border-brass border-t-transparent rounded-full animate-spin" />
                <span role="status">Generating code...</span>
              </div>
            ) : qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR code for ${restaurant.name}`}
                className="w-full aspect-square rounded-xl object-contain block"
              />
            ) : (
              <div className="flex w-full aspect-square flex-col items-center justify-center gap-2 text-sm">
                <p role="alert">Could not generate this QR code.</p>
                <button type="button" className="min-h-11 rounded-xl border border-current px-3 font-bold"
                  onClick={() => { setQrResult(undefined); setGenerationAttempt(attempt => attempt + 1); }}>Try again</button>
              </div>
            )}
          </div>

          <p className="text-xs font-bold text-ink dark:text-cream font-heading">
            {restaurant.name}
          </p>
          <p className="text-[11px] text-ink-muted dark:text-cream-muted mt-0.5">
            {tableInput.trim() ? `Table ${tableInput.trim()} Specific Code` : 'General Restaurant Menu'}
          </p>

          {/* Action buttons */}
          <div className="flex items-center gap-2 mt-5 w-full max-w-xs">
            <button
              type="button"
              onClick={handleDownload}
              disabled={!qrDataUrl}
              className="flex-1 min-h-11 px-3 bg-olive-deep hover:bg-olive-rich dark:bg-brass dark:hover:bg-[#B88A3B] text-paper-base dark:text-night-base font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-xs disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4" />
              <span>Download PNG</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={!qrDataUrl}
              className="min-h-11 px-3.5 bg-paper-base hover:bg-paper-subtle dark:bg-night-subtle dark:hover:bg-night-border text-olive-deep dark:text-brass-light border border-paper-border dark:border-night-border font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              title="Print QR code card"
            >
              <Printer className="w-4 h-4" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Right: URL & Table Context Configuration */}
        <div className="bg-paper-card dark:bg-night-panel border border-paper-border dark:border-night-border p-5 sm:p-6 rounded-3xl shadow-xs space-y-5">
          <div>
            <h3 className="text-base font-bold text-ink dark:text-cream font-heading">
              Configure Target Destination
            </h3>
            <p className="text-xs text-ink-muted dark:text-cream-muted mt-1">
              Customize the URL destination encoded inside this QR code.
            </p>
          </div>

          {/* Table Context (Uses existing query parameter ?t= without modifying tables DB) */}
          <div className="space-y-2">
            <label htmlFor="table-input" className="block text-xs font-bold text-ink dark:text-cream">
              Table Context (Optional)
            </label>
            <div className="flex gap-2">
              <input
                id="table-input"
                type="text"
                value={tableInput}
                onChange={(e) => setTableInput(e.target.value)}
                placeholder="e.g. 1, 4, Patio 2, Bar"
                className="flex-1 min-h-[42px] px-3.5 text-xs sm:text-sm rounded-xl bg-paper-base dark:bg-night-subtle border border-paper-border dark:border-night-border text-ink dark:text-cream focus:outline-none focus:border-brass"
              />
              {tableInput && (
                <button
                  type="button"
                  onClick={() => setTableInput('')}
                  className="px-3 min-h-[42px] bg-paper-base dark:bg-night-subtle border border-paper-border dark:border-night-border text-xs font-semibold rounded-xl text-ink-muted dark:text-cream-muted cursor-pointer hover:text-ink dark:hover:text-cream"
                >
                  Clear Table
                </button>
              )}
            </div>
            <p className="text-[11px] text-ink-muted dark:text-cream-muted leading-snug">
              When set, customers scanning this code arrive with this table badge automatically preselected.
            </p>

            {/* Quick table buttons */}
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              <span className="text-[10px] text-ink-muted dark:text-cream-muted">Quick presets:</span>
              {['1', '2', '3', '4', '5'].map((tbl) => (
                <button
                  key={tbl}
                  type="button"
                  onClick={() => setTableInput(tbl)}
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border transition-colors cursor-pointer ${
                    tableInput === tbl
                      ? 'bg-olive-deep text-paper-base border-brass dark:bg-brass dark:text-night-base'
                      : 'bg-paper-base dark:bg-night-subtle text-ink-muted dark:text-cream-muted border-paper-border dark:border-night-border'
                  }`}
                >
                  Table {tbl}
                </button>
              ))}
            </div>
          </div>

          {/* Full Scannable URL with copy button */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-ink dark:text-cream">
              Encoded Destination URL
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                ref={shareLinkInput}
                aria-label="QR menu address"
                value={fullPublicUrl}
                className="flex-1 min-h-[42px] px-3.5 text-xs font-mono rounded-xl bg-paper-base dark:bg-night-subtle border border-paper-border dark:border-night-border text-olive-deep dark:text-brass-light select-all"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[42px] px-3.5 bg-paper-base hover:bg-paper-subtle dark:bg-night-subtle dark:hover:bg-night-border text-olive-deep dark:text-brass-light border border-paper-border dark:border-night-border font-semibold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            {currentCopy && <p role="status" className="mt-2 text-xs">{copied ? 'Menu link copied.' : 'Could not copy automatically. Select and copy the menu address.'}</p>}
          </div>

          {/* Direct link test */}
          <div className="pt-2">
            <a
              href={fullPublicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-olive-deep dark:text-brass hover:underline"
            >
              <span>Test destination in new tab</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
