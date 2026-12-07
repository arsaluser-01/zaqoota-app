const retryCooldownMs = 8_000;
const maxRemembered = 32;

/** A short in-memory hint, not a negative network cache or a permanence claim. */
export function createDishPosterFailures(now = () => performance.now()) {
  const failed = new Map<string, number>();
  return {
    remaining(url: string) {
      const recorded = failed.get(url);
      if (recorded === undefined) return 0;
      const remaining = retryCooldownMs - (now() - recorded);
      if (remaining > 0) return remaining;
      failed.delete(url);
      return 0;
    },
    record(url: string, offline = false) {
      if (offline || !/^https?:\/\//.test(url)) return;
      failed.delete(url);
      failed.set(url, now());
      if (failed.size > maxRemembered) {
        const oldest = failed.keys().next().value;
        if (oldest !== undefined) failed.delete(oldest);
      }
    },
    clear(url: string) {
      failed.delete(url);
    },
  };
}
