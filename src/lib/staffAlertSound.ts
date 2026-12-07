export type StaffToneResult = 'rendered' | 'paused' | 'failed';

/**
 * A Web Audio completion event confirms that the local graph ended the tone,
 * not that a speaker reproduced it. Do not infer device volume or OS delivery.
 */
export function playStaffAlertTone(context: AudioContext): Promise<StaffToneResult> {
  if (context.state !== 'running') return Promise.resolve('paused');
  return new Promise(resolve => {
    let tone: OscillatorNode | undefined;
    let gain: GainNode | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let settled = false;
    function finish(result: StaffToneResult) {
      if (settled) return;
      settled = true;
      if (timeout !== undefined) clearTimeout(timeout);
      if (tone) tone.onended = null;
      try { tone?.disconnect(); } catch { /* No live graph connection. */ }
      try { gain?.disconnect(); } catch { /* No live graph connection. */ }
      resolve(result);
    }
    try {
      const start = context.currentTime;
      tone = context.createOscillator();
      gain = context.createGain();
      tone.frequency.value = 660;
      gain.gain.setValueAtTime(0.15, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
      tone.connect(gain).connect(context.destination);
      tone.onended = () => finish(context.state === 'running' ? 'rendered' : 'paused');
      timeout = setTimeout(() => finish(context.state === 'running' ? 'failed' : 'paused'), 1200);
      tone.start(start);
      tone.stop(start + 0.3);
    } catch {
      finish(context.state === 'running' ? 'failed' : 'paused');
    }
  });
}

/** A blocked autoplay resume may never settle, even with a supported API. */
export function resumeStaffAlertAudio(context: AudioContext): Promise<boolean> {
  if (context.state === 'running') return Promise.resolve(true);
  return new Promise(resolve => {
    const timeout = setTimeout(() => resolve(context.state === 'running'), 1500);
    const finish = () => {
      clearTimeout(timeout);
      resolve(context.state === 'running');
    };
    try {
      // Call during the click handler rather than deferring past user activation.
      void context.resume().then(finish, finish);
    } catch {
      finish();
    }
  });
}
