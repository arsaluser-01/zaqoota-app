import { useMenuCopy } from '../lib/menuCopy';
import React, { useEffect, useState } from 'react';
import { Gift, QrCode } from 'lucide-react';
import { loyaltyButton, type Code, type LoyaltyAction } from '../lib/loyalty';
import { loyaltyQrPayload } from '../lib/loyaltyQr';

export default function LoyaltyCodeCard({ code, action }: { code: Code; action: LoyaltyAction }) {
  const tr = useMenuCopy();
  const [now, setNow] = useState(Date.now);
  const [qr, setQr] = useState<string | null>();
  const [copyStatus, setCopyStatus] = useState('');
  const seconds = Math.max(0, Math.ceil((Date.parse(code.expires_at) - now) / 1000));
  const active = seconds > 0;
  const title = tr(action === 'award' ? 'Stamp code' : 'Reward code');

  useEffect(() => {
    if (!active) return;
    const expiryTimer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(expiryTimer);
  }, [active]);
  useEffect(() => {
    const payload = loyaltyQrPayload(code.code);
    if (!active || !payload) return;
    let current = true;
    void import('qrcode').then(({ default: QRCode }) =>
      QRCode.toDataURL(payload, { width: 288, margin: 4, errorCorrectionLevel: 'M' }))
      .then(image => { if (current) setQr(image); })
      .catch(() => { if (current) setQr(null); });
    return () => { current = false; };
  }, [active, code.code]);

  async function copyCode() {
    if (!(Date.parse(code.expires_at) > Date.now())) { setNow(Date.now()); return; }
    try {
      await navigator.clipboard.writeText(code.code);
      setCopyStatus('One-time code copied.');
    } catch {
      setCopyStatus('Copy is unavailable. You can select the one-time code below.');
    }
  }

  return <section aria-label={title} className="overflow-hidden rounded-2xl border border-[#C5A059] bg-[#F8F3E8] text-[#152E2B]">
    <div className="flex items-center gap-3 bg-[#152E2B] p-4 text-white">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#F6C66A] text-[#152E2B]">
        {action === 'award' ? <QrCode aria-hidden="true" className="size-5" /> : <Gift aria-hidden="true" className="size-5" />}
      </span>
      <div><p className="text-xs font-semibold text-[#F6C66A]">{tr("RESTAURANT REWARDS")}</p><h4 className="text-lg font-bold">{title}</h4></div>
    </div>
    {active ? <div className="space-y-3 p-4">
      <p className="text-sm font-semibold">{tr("Show this QR to your waiter, not your recovery key.")}</p>
      <div className="mx-auto grid aspect-square w-full max-w-[232px] place-items-center rounded-xl border border-[#D9C99F] bg-white p-1">
        {qr ? <img className="h-full w-full" width={288} height={288} src={qr} alt={tr('{title} QR for staff to scan', {title})} />
          : <p className="px-4 text-center text-sm">{qr === null ? tr("Could not draw the QR. Use the one-time code below.") : tr("Preparing your QR…")}</p>}
      </div>
      <p className="text-center text-sm tabular-nums">{tr('One use · {time} left', {time: Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')})}</p>
      <details>
        <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold underline">{tr("Show manual entry code")}</summary>
        <div className="mt-1 space-y-2">
          <output className="block select-all rounded-lg bg-white p-2 font-mono text-sm [overflow-wrap:anywhere]">{code.code}</output>
          <button className={loyaltyButton} type="button" onClick={() => void copyCode()}>{tr("Copy one-time code")}</button>
          {copyStatus && <p role="status" className="text-sm">{copyStatus}</p>}
        </div>
      </details>
      <p className="text-xs">A new code replaces this one. Staff still check the receipt before adding a stamp.</p>
    </div> : <p role="status" className="p-4 text-sm font-semibold">{tr("This code expired. Generate a new code above.")}</p>}
  </section>;
}
