const tableConnectionTimeoutMs = 8000;

export async function withTableConnectionDeadline<T>(
  request: (signal: AbortSignal) => Promise<T>,
  parent: AbortSignal,
  timeoutMs = tableConnectionTimeoutMs,
): Promise<T> {
  if (parent.aborted) throw new DOMException('Table connection cancelled', 'AbortError');
  const controller = new AbortController();
  const cancel = () => controller.abort(new DOMException('Table connection cancelled', 'AbortError'));
  parent.addEventListener('abort', cancel, { once: true });
  let onAbort: (() => void) | undefined;
  const stopped = new Promise<never>((_, reject) => {
    onAbort = () => reject(controller.signal.reason);
    controller.signal.addEventListener('abort', onAbort, { once: true });
  });
  const timer = setTimeout(() => controller.abort(new DOMException('Table connection timed out', 'TimeoutError')), timeoutMs);
  try {
    return await Promise.race([stopped, Promise.resolve().then(() => {
      if (controller.signal.aborted) throw controller.signal.reason;
      return request(controller.signal);
    })]);
  } finally {
    clearTimeout(timer);
    parent.removeEventListener('abort', cancel);
    if (onAbort) controller.signal.removeEventListener('abort', onAbort);
  }
}
