import { describe, expect, it } from 'vitest';
import { arAccessDeniedGuidance, isArAccessDenied } from './arPermissionRecovery';

describe('AR permission guidance', () => {
  it('recognizes permission and policy denials without labelling unrelated errors', () => {
    expect(isArAccessDenied(new DOMException('Denied', 'NotAllowedError'))).toBe(true);
    expect(isArAccessDenied({ name: 'SecurityError' })).toBe(true);
    for (const error of [undefined, null, 'denied', new Error('Network'), { name: 'NotSupportedError' }]) {
      expect(isArAccessDenied(error)).toBe(false);
    }
  });
  it('explains explicit retry, browser settings and continued photo/3D access', () => {
    expect(arAccessDeniedGuidance).toContain('View on your table');
    expect(arAccessDeniedGuidance).toContain('If no permission prompt appears');
    expect(arAccessDeniedGuidance).toContain('site settings');
    expect(arAccessDeniedGuidance).toContain('Photos and inline 3D remain available');
  });
});
