import { describe, expect, it } from 'vitest';
import { readPilotPreview } from './pilotPreview';
const base = 'https://project.supabase.co';
const signed = `${base}/storage/v1/object/sign/models/restaurant/dish/model.glb?token=asset`;
const hash = (value: unknown) => '#preview=' + encodeURIComponent(JSON.stringify(value));
const payload = { original: signed, candidate: signed, expiresAt: 100000, name: 'Burger' };
describe('private pilot preview input', () => {
  it('accepts short-lived signed model capabilities on the configured project', () => {
    expect(readPilotPreview(hash(payload), base, 1000)?.name).toBe('Burger');
  });
  it('rejects expired, public, external, non-model and malformed links', () => {
    for (const candidate of [signed.replace('/sign/', '/public/'), signed.replace('project.', 'attacker.'), signed.replace('.glb', '.html')]) {
      expect(readPilotPreview(hash({ ...payload, candidate }), base, 1000)).toBeNull();
    }
    expect(readPilotPreview(hash(payload), base, 100001)).toBeNull();
    expect(readPilotPreview('#preview=no', base)).toBeNull();
  });
});
