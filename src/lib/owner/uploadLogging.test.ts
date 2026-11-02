import { afterEach, expect, it, vi } from 'vitest';
import { logOwnerUpload } from './uploadLogging';
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });
it('stays silent without an explicit development opt-in', () => {
  const log = vi.spyOn(console, 'debug').mockImplementation(() => {});
  vi.stubEnv('DEV', true); vi.stubEnv('VITE_OWNER_UPLOAD_DEBUG', 'false');
  logOwnerUpload('failed');
  expect(log).not.toHaveBeenCalled();
});
it('stays silent in production even if the flag is enabled', () => {
  const log = vi.spyOn(console, 'debug').mockImplementation(() => {});
  vi.stubEnv('DEV', false); vi.stubEnv('VITE_OWNER_UPLOAD_DEBUG', 'true');
  logOwnerUpload('failed');
  expect(log).not.toHaveBeenCalled();
});
it('logs only allowlisted metadata during opted-in development', () => {
  const log = vi.spyOn(console, 'debug').mockImplementation(() => {});
  vi.stubEnv('DEV', true); vi.stubEnv('VITE_OWNER_UPLOAD_DEBUG', 'true');
  logOwnerUpload('failed', { step: 3, bucket: 'models', errorCode: '42501', userEmail: 'private@example.com', storagePath: 'secret/path', rawError: { token: 'secret' } });
  expect(log).toHaveBeenCalledWith('[Owner upload]', 'failed', { step: 3, bucket: 'models', code: '42501' });
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/private|secret/);
});
