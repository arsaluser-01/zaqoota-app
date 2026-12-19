import { withTableConnectionDeadline } from './tableConnectionDeadline';

const retryDelayMs = 5000;

/** One bounded service-queue read at a time for a single mounted workspace. */
export function createServiceQueueRefresh<T>({
  read, apply, onFailure, canRead,
}: {
  read: (signal: AbortSignal) => Promise<T>;
  apply: (result: T) => boolean;
  onFailure: () => void;
  canRead: (allowHidden: boolean) => boolean;
}) {
  const scope = new AbortController();
  let running = false;
  let pending: boolean | null = null;
  let retry: ReturnType<typeof setTimeout> | undefined;

  function clearRetry() {
    clearTimeout(retry);
    retry = undefined;
  }

  async function refresh(allowHidden = false): Promise<void> {
    if (scope.signal.aborted || !canRead(allowHidden)) return;
    if (running) {
      pending = allowHidden || pending === true;
      return;
    }
    clearRetry();
    running = true;
    let succeeded = false;
    try {
      const result = await withTableConnectionDeadline(read, scope.signal);
      if (scope.signal.aborted || !canRead(true)) return;
      succeeded = apply(result);
      if (!succeeded) onFailure();
    } catch {
      if (!scope.signal.aborted) onFailure();
    } finally {
      running = false;
      const queued = pending;
      pending = null;
      if (!scope.signal.aborted) {
        if (succeeded) {
          if (queued !== null) void refresh(queued);
        } else if (canRead(false)) {
          retry = setTimeout(() => { void refresh(); }, retryDelayMs);
        }
      }
    }
  }

  return {
    refresh,
    stop() {
      clearRetry();
      scope.abort();
      pending = null;
    },
  };
}
