/** WebXR permission/policy errors must be returned to the user, not retried
 * automatically or treated as proof that AR is unsupported. */
export function isArAccessDenied(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const name = (error as { name?: unknown }).name;
  return name === 'NotAllowedError' || name === 'SecurityError';
}

export const arAccessDeniedGuidance = 'Camera or AR access wasn’t allowed. Tap “View on your table” to try again. If no permission prompt appears, open Chrome’s site settings for this address and allow Camera and Augmented reality (if listed), then return and try again. If access is still blocked, check Chrome’s camera permission in your phone settings. Your browser may require a reload after permissions change. Photos and inline 3D remain available.';
