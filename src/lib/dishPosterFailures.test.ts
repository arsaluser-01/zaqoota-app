import { describe, expect, it } from 'vitest';
import { createDishPosterFailures } from './dishPosterFailures';

describe('dish poster retry cooldown', () => {
  it('defers the identical failed URL only for eight seconds and does not conflate new versions', () => {
    let now = 1000;
    const failures = createDishPosterFailures(() => now);
    const url = 'https://media.example.invalid/dish.jpg?version=1';
    failures.record(url);
    expect(failures.remaining(url)).toBeGreaterThan(0);
    expect(failures.remaining(url.replace('=1', '=2'))).toBe(0);
    now += 7999;
    expect(failures.remaining(url)).toBeGreaterThan(0);
    now += 1;
    expect(failures.remaining(url)).toBe(0);
  });

  it('does not remember an offline failure or data and blob previews', () => {
    const failures = createDishPosterFailures();
    for (const url of ['blob:https://example.invalid/dish', 'data:image/png;base64,AA==']) {
      failures.record(url);
      expect(failures.remaining(url)).toBe(0);
    }
    failures.record('https://example.invalid/dish', true);
    expect(failures.remaining('https://example.invalid/dish')).toBe(0);
  });

  it('caps memory at 32 exact URLs and clears a prior failure after a successful load', () => {
    const failures = createDishPosterFailures();
    const url = (i: number) => 'https://example.invalid/dish-' + i;
    for (let i = 0; i <= 32; i++) failures.record(url(i));
    expect(failures.remaining(url(0))).toBe(0);
    expect(failures.remaining(url(1))).toBeGreaterThan(0);
    expect(failures.remaining(url(32))).toBeGreaterThan(0);
    failures.clear(url(32));
    expect(failures.remaining(url(32))).toBe(0);
  });
});
