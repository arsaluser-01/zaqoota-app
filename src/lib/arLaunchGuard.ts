/** Synchronous lock: React state alone cannot exclude two taps in one render. */
export function createArLaunchGuard() {
  let generation = 0;
  let busy = false;
  return {
    begin(): number | null {
      if (busy) return null;
      busy = true;
      return ++generation;
    },
    isCurrent(attempt: number) { return busy && attempt === generation; },
    isBusy() { return busy; },
    reset() { busy = false; generation += 1; },
  };
}
