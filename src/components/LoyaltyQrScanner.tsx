import React, { useEffect, useRef, useState } from 'react';
import { loyaltyButton } from '../lib/loyalty';
import { readLoyaltyQr } from '../lib/loyaltyQr';

function stopStream(value: MediaStream | null) {
  value?.getTracks().forEach(track => track.stop());
}

export default function LoyaltyQrScanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState('Starting the camera…');
  const [failed, setFailed] = useState(false);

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

  return <div className="space-y-2 rounded-xl border border-current/25 p-3">
    <video ref={videoRef} muted playsInline autoPlay hidden={failed} aria-label="Loyalty QR camera preview"
      className="aspect-video w-full max-w-md rounded-lg bg-black object-contain" />
    <p role="status" className="text-sm">{message}</p>
    <button type="button" className={loyaltyButton} onClick={onClose}>Close scanner</button>
  </div>;
}
