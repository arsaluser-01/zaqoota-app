import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { OwnerRestaurant } from '../../types/owner';
import {
  QrCode,
  Download,
  Copy,
  Check,
  Printer,
  ExternalLink,
  AlertTriangle,
  Layers,
  Utensils,
} from 'lucide-react';

interface OwnerQrSectionProps {
  restaurant: OwnerRestaurant;
}

export const OwnerQrSection: React.FC<OwnerQrSectionProps> = ({ restaurant }) => {
  const [tableInput, setTableInput] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const isPreviewUrl = typeof window !== 'undefined' && window.location.hostname.includes('run.app');

  // Compute the live public URL (with table parameter if specified)
  const fullPublicUrl = React.useMemo(() => {
    const base = `${origin}/m/${encodeURIComponent(restaurant.public_code)}`;
    const trimmedTable = tableInput.trim();
    if (!trimmedTable) return base;
    return `${base}?t=${encodeURIComponent(trimmedTable)}`;
  }, [origin, restaurant.public_code, tableInput]);

  // Generate truly scannable QR code whenever URL changes
  useEffect(() => {
    let active = true;
    setIsGenerating(true);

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
        if (active) {
          setQrDataUrl(url);
          setIsGenerating(false);
        }
      })
      .catch((err) => {
        console.error('Failed to generate QR code', err);
        if (active) setIsGenerating(false);
      });

    return () => {
      active = false;
    };
  }, [fullPublicUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullPublicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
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
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] p-5 sm:p-6 rounded-3xl shadow-xs transition-colors">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-[#283618] dark:bg-[#C5A059] text-[#FAF8F5] dark:text-[#131714] flex items-center justify-center">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
              QR Code Generator
            </h2>
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C]">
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
            Temporary Preview Environment Notice
          </p>
          <p className="leading-relaxed opacity-90">
            The generated QR code points to your current live preview URL (<code className="font-mono font-semibold bg-amber-500/20 px-1 py-0.5 rounded">{origin}</code>).
            {isPreviewUrl && (
              <span>
                {' '}This is a <strong>temporary AI Studio development domain</strong> and must <strong>not</strong> be permanently printed on physical table cards, stickers, or acrylic holders for customer pilots, as preview URLs can expire.
              </span>
            )}
            {' '}Test and scan it freely on your smartphone during development.
          </p>
        </div>
      </div>

      {/* Main QR Display & Configuration */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        {/* Left: Scannable Code Display */}
        <div className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] p-6 rounded-3xl shadow-xs text-center flex flex-col items-center justify-center">
          <div className="p-4 bg-[#FAF8F5] border border-[#E6E2D8] rounded-2xl shadow-inner mb-4 inline-block">
            {isGenerating ? (
              <div className="w-64 h-64 flex flex-col items-center justify-center text-xs text-[#636D64] gap-2">
                <div className="w-8 h-8 border-3 border-[#C5A059] border-t-transparent rounded-full animate-spin" />
                <span>Generating code...</span>
              </div>
            ) : qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR code for ${restaurant.name}`}
                className="w-64 h-64 rounded-xl object-contain block"
              />
            ) : (
              <canvas ref={canvasRef} className="w-64 h-64" />
            )}
          </div>

          <p className="text-xs font-bold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
            {restaurant.name}
          </p>
          <p className="text-[11px] text-[#636D64] dark:text-[#9BA69C] mt-0.5">
            {tableInput.trim() ? `Table ${tableInput.trim()} Specific Code` : 'General Restaurant Menu'}
          </p>

          {/* Action buttons */}
          <div className="flex items-center gap-2 mt-5 w-full max-w-xs">
            <button
              type="button"
              onClick={handleDownload}
              disabled={!qrDataUrl}
              className="flex-1 min-h-[42px] px-3 bg-[#283618] hover:bg-[#354720] dark:bg-[#C5A059] dark:hover:bg-[#B88A3B] text-[#FAF8F5] dark:text-[#131714] font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>Download PNG</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[42px] px-3.5 bg-[#FAF8F5] hover:bg-[#F3EFEA] dark:bg-[#242D26] dark:hover:bg-[#2F3B32] text-[#283618] dark:text-[#EADCB9] border border-[#E6E2D8] dark:border-[#2F3B32] font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              title="Print QR code card"
            >
              <Printer className="w-4 h-4" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Right: URL & Table Context Configuration */}
        <div className="bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] p-5 sm:p-6 rounded-3xl shadow-xs space-y-5">
          <div>
            <h3 className="text-base font-bold text-[#1C2520] dark:text-[#F5F2EB] font-heading">
              Configure Target Destination
            </h3>
            <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mt-1">
              Customize the URL destination encoded inside this QR code.
            </p>
          </div>

          {/* Table Context (Uses existing query parameter ?t= without modifying tables DB) */}
          <div className="space-y-2">
            <label htmlFor="table-input" className="block text-xs font-bold text-[#1C2520] dark:text-[#F5F2EB]">
              Table Context (Optional)
            </label>
            <div className="flex gap-2">
              <input
                id="table-input"
                type="text"
                value={tableInput}
                onChange={(e) => setTableInput(e.target.value)}
                placeholder="e.g. 1, 4, Patio 2, Bar"
                className="flex-1 min-h-[42px] px-3.5 text-xs sm:text-sm rounded-xl bg-[#FAF8F5] dark:bg-[#242D26] border border-[#E6E2D8] dark:border-[#2F3B32] text-[#1C2520] dark:text-[#F5F2EB] focus:outline-none focus:border-[#C5A059]"
              />
              {tableInput && (
                <button
                  type="button"
                  onClick={() => setTableInput('')}
                  className="px-3 min-h-[42px] bg-[#FAF8F5] dark:bg-[#242D26] border border-[#E6E2D8] dark:border-[#2F3B32] text-xs font-semibold rounded-xl text-[#636D64] dark:text-[#9BA69C] cursor-pointer hover:text-[#1C2520] dark:hover:text-[#F5F2EB]"
                >
                  Clear Table
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#636D64] dark:text-[#9BA69C] leading-snug">
              When set, customers scanning this code arrive with this table badge automatically preselected.
            </p>

            {/* Quick table buttons */}
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              <span className="text-[10px] text-[#636D64] dark:text-[#9BA69C]">Quick presets:</span>
              {['1', '2', '3', '4', '5'].map((tbl) => (
                <button
                  key={tbl}
                  type="button"
                  onClick={() => setTableInput(tbl)}
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border transition-colors cursor-pointer ${
                    tableInput === tbl
                      ? 'bg-[#283618] text-[#FAF8F5] border-[#C5A059] dark:bg-[#C5A059] dark:text-[#131714]'
                      : 'bg-[#FAF8F5] dark:bg-[#242D26] text-[#636D64] dark:text-[#9BA69C] border-[#E6E2D8] dark:border-[#2F3B32]'
                  }`}
                >
                  Table {tbl}
                </button>
              ))}
            </div>
          </div>

          {/* Full Scannable URL with copy button */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#1C2520] dark:text-[#F5F2EB]">
              Encoded Destination URL
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={fullPublicUrl}
                className="flex-1 min-h-[42px] px-3.5 text-xs font-mono rounded-xl bg-[#FAF8F5] dark:bg-[#242D26] border border-[#E6E2D8] dark:border-[#2F3B32] text-[#283618] dark:text-[#EADCB9] select-all"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[42px] px-3.5 bg-[#FAF8F5] hover:bg-[#F3EFEA] dark:bg-[#242D26] dark:hover:bg-[#2F3B32] text-[#283618] dark:text-[#EADCB9] border border-[#E6E2D8] dark:border-[#2F3B32] font-semibold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* Direct link test */}
          <div className="pt-2">
            <a
              href={fullPublicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#283618] dark:text-[#C5A059] hover:underline"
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
