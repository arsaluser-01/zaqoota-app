import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { operatorSessionKey } from '../../lib/operator';

const token = (claims: object) => `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`;
const verified = { sub: 'operator', session_id: 'one', aal: 'aal2', name: 'ۓ?>' };

describe('operator session changes', () => {
  it('identifies a session by person, sign-in and authenticator level', () => {
    const key = operatorSessionKey(token(verified));
    expect(key).not.toBe('');
    expect(operatorSessionKey(token({ ...verified, exp: 2 }))).toBe(key);
    for (const change of [{ sub: 'other' }, { session_id: 'two' }, { aal: 'aal1' }])
      expect(operatorSessionKey(token({ ...verified, ...change }))).not.toBe(key);
    for (const bad of ['', 'a.b.c', token({ sub: 'operator' })]) expect(operatorSessionKey(bad)).toBe('');
  });

  it('keeps the page for the same verified session and rechecks everything else', () => {
    const portal = readFileSync(new URL('./AdminPortal.tsx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    const body = portal.match(/onAuthStateChange\(\(_event, session\) => \{\n([\s\S]*?)\n    \}\) \?\? \{ data: null \}/)?.[1];
    expect(body).toBeDefined();
    const rechecks = (session: { access_token: string } | null, allowed: string) => {
      const setPhase = vi.fn();
      new Function('session', 'allowedSession', 'operatorSessionKey', 'setPhase', 'generation',
        'setRows', 'setDetail', 'setPlans', 'setPlanState', 'setTimeout', body!)(
        session, { current: allowed }, operatorSessionKey, setPhase, { current: 0 },
        vi.fn(), vi.fn(), vi.fn(), vi.fn(), vi.fn());
      return setPhase.mock.calls.length > 0;
    };
    const same = { access_token: token(verified) };
    const allowed = operatorSessionKey(same.access_token);
    expect(rechecks(same, allowed)).toBe(false);
    expect(rechecks(null, allowed)).toBe(true);
    expect(rechecks(same, '')).toBe(true);
    expect(rechecks({ access_token: 'unreadable' }, '')).toBe(true);
    expect(rechecks({ access_token: token({ ...verified, sub: 'other' }) }, allowed)).toBe(true);
    expect(rechecks({ access_token: token({ ...verified, aal: 'aal1' }) }, allowed)).toBe(true);
  });
});
