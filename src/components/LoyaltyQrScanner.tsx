import React, { useEffect, useId, useRef, useState } from 'react';
import { readLoyaltyQr } from '../lib/loyaltyQr';

function stopStream(value: MediaStream | null) {
  value?.getTracks().forEach(track => track.stop());
}

export default function LoyaltyQrScanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const hintId = useId();
  const [message, setMessage] = useState('Starting the camera…');
  const [failed, setFailed] = useState(false);

  const dismissDialog = () => {
    const dialog = dialogRef.current;
    if (dialog?.open && typeof dialog.close === 'function') dialog.close();
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    const body = document.body;
    const previousOverflow = body.style.overflow;
    body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      if (dialog.open && typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
      body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let active = true;
    let stream: MediaStream | null = null;
    let timer: number | undefined;
    const stop = () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
      stopStream(stream);
      stream = null;
      video.srcObject = null;
    };
    const fail = (notice: string) => {
      if (!active) return;
      stop();
      setFailed(true);
      setMessage(notice);
    };
    const onHidden = () => {
      if (document.hidden) fail('The camera stopped when you left this tab. Close the scanner to try again or enter the code manually.');
    };
    document.addEventListener('visibilitychange', onHidden);
    async function scan() {
      if (!video || !active) return;
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera unavailable');
        const captured = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' } } });
        if (!active) { stopStream(captured); return; }
        stream = captured;
        video.srcObject = stream;
        await video.play();
        const { default: jsQR } = await import('jsqr');
        if (!active) return;
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('Decoder unavailable');
        setMessage('Point the camera at the customer’s loyalty QR.');
        const tick = () => {
          if (!active || !video) return;
          try {
            if (video.readyState >= 2 && video.videoWidth && video.videoHeight) {
              const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
              const width = Math.max(1, Math.round(video.videoWidth * scale));
              const height = Math.max(1, Math.round(video.videoHeight * scale));
              if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
              ctx.drawImage(video, 0, 0, width, height);
              const frame = ctx.getImageData(0, 0, width, height);
              const result = jsQR(frame.data, width, height, { inversionAttempts: 'dontInvert' });
              if (result) {
                const code = readLoyaltyQr(result.data);
                if (code) {
                  stop();
                  const dialog = dialogRef.current;
                  if (dialog?.open && typeof dialog.close === 'function') dialog.close();
                  onCode(code);
                  return;
                }
                setMessage('That isn’t a FoodLantern loyalty QR. Try the customer’s Stamp or Reward code.');
              }
            }
            timer = window.setTimeout(tick, 180);
          } catch { fail('The camera could not read the QR. Enter the one-time code manually.'); }
        };
        tick();
      } catch { fail('Could not start the camera. Check browser camera permission or enter the code manually.'); }
    }
    if (document.hidden) onHidden();
    else void scan();
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      stop();
    };
  }, [onCode]);

  return <dialog ref={dialogRef} aria-labelledby={titleId} aria-describedby={hintId}
    onCancel={event => { event.preventDefault(); dismissDialog(); onClose(); }}
    className="fixed inset-0 m-0 h-[100dvh] max-h-none w-full max-w-none overflow-hidden border-none bg-[#152e2b] p-0 text-white backdrop:bg-black/60 [@media(min-width:640px)_and_(not_(pointer:coarse))]:m-auto [@media(min-width:640px)_and_(not_(pointer:coarse))]:h-[min(46rem,90dvh)] [@media(min-width:640px)_and_(not_(pointer:coarse))]:max-w-lg [@media(min-width:640px)_and_(not_(pointer:coarse))]:rounded-2xl">
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id={titleId} className="text-lg font-bold">Scan loyalty QR</h2>
          <p id={hintId} className="text-sm text-white/80">Ask the customer to show their Stamp or Reward QR.</p>
        </div>
        <button ref={closeRef} type="button"
          className="min-h-11 shrink-0 rounded-lg border border-white/60 px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6c66a]"
          onClick={() => { dismissDialog(); onClose(); }}>Close scanner</button>
      </div>
      <div className="relative min-h-28 flex-1 overflow-hidden rounded-xl bg-black" hidden={failed}>
        <video ref={videoRef} muted playsInline autoPlay aria-label="Loyalty QR camera preview"
          className="absolute inset-0 h-full w-full object-contain" />
        <span aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 aspect-square h-[60%] max-h-48 max-w-[68%] -translate-x-1/2 -translate-y-1/2 rounded-2xl border-2 border-[#f6c66a] shadow-[0_0_0_1px_black]" />
      </div>
      <div className="shrink-0 space-y-2">
        <p role="status" className="text-sm">{message}</p>
        <button type="button"
          className="min-h-11 w-full rounded-lg bg-[#f6c66a] px-3 text-sm font-bold text-[#152e2b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          onClick={() => { dismissDialog(); onClose(); }}>Enter code manually</button>
      </div>
    </div>
  </dialog>;
}
