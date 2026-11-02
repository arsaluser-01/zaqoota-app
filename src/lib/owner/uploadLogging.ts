/** Verbose upload diagnostics require an explicit development-only opt-in. */
export function logOwnerUpload(event: 'started' | 'succeeded' | 'failed', details: Record<string, unknown> = {}): void {
  if (!import.meta.env.DEV || import.meta.env.VITE_OWNER_UPLOAD_DEBUG !== 'true') return;
  const code = typeof details.errorCode === 'string' && /^[a-zA-Z0-9_.-]{1,40}$/.test(details.errorCode)
    ? details.errorCode : undefined;
  console.debug('[Owner upload]', event, {
    step: typeof details.step === 'number' ? details.step : undefined,
    bucket: details.bucket === 'models' ? 'models' : undefined,
    code,
  });
}
