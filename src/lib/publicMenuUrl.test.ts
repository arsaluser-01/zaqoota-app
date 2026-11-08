import { describe, expect, it } from 'vitest';
import { buildPublicMenuUrl, resolvePublicMenuOrigin } from './publicMenuUrl';
describe('stable QR links', () => {
  it('uses the stable deployment independently of the dashboard origin', () => {
    expect(buildPublicMenuUrl('6182f307')).toBe('https://zaqoota-app.vercel.app/m/6182f307');
  });
  it('encodes table labels and restaurant codes without altering route boundaries', () => {
    const url = new URL(buildPublicMenuUrl('a/b', ' A & 4 '));
    expect(url.pathname).toBe('/m/a%2Fb'); expect(url.searchParams.get('t')).toBe('A & 4');
  });
  it('accepts a durable HTTPS domain override and rejects unsafe or preview configuration', () => {
    expect(resolvePublicMenuOrigin('https://menu.example.com')).toBe('https://menu.example.com');
    for (const origin of ['http://localhost:3000', 'https://test.run.app', 'https://app-git-fix-team.vercel.app', 'https://user:password@example.com', 'https://menu.example.com/path']) {
      expect(resolvePublicMenuOrigin(origin)).toBe('https://zaqoota-app.vercel.app');
    }
  });
});
