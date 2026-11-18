/** WebXR permission/policy errors must be returned to the user, not retried
 * automatically or treated as proof that AR is unsupported. */
export function isArAccessDenied(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const name = (error as { name?: unknown }).name;
  return name === 'NotAllowedError' || name === 'SecurityError';
}

export const arAccessDeniedGuidance = 'Camera or AR access wasn’t allowed. Chrome controls permission prompts. “Never allow” may block another prompt. In Chrome, open Site controls → Permissions and allow Camera and Augmented reality (if listed). Return and try again; if still blocked, reload this dish. Photos and inline 3D still work.';
