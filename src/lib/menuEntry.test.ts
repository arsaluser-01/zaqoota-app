import { describe, expect, it } from 'vitest';
import { resolveMenuEntry } from './menuEntry';

const origin = 'https://menu.example.test';

describe('resolveMenuEntry', () => {
  it('keeps manual restaurant codes and optional table labels', () => {
    expect(resolveMenuEntry('  bistro-paris ', ' Patio 2 & Bar ', origin)).toEqual({ code: 'bistro-paris', table: 'Patio 2 & Bar' });
    expect(resolveMenuEntry('demo', '', origin)).toEqual({ code: 'demo', table: undefined });
  });

  it('opens a pasted QR link with its decoded table label', () => {
    expect(resolveMenuEntry(` ${origin}/m/test%20restaurant?t=Patio+2+%26+Bar `, '', origin))
      .toEqual({ code: 'test restaurant', table: 'Patio 2 & Bar' });
  });

  it('accepts a relative QR path and the existing table query spelling', () => {
    expect(resolveMenuEntry('/m/demo/?table=2', '2', origin)).toEqual({ code: 'demo', table: '2' });
  });

  it('allows a table to be entered for a general menu link', () => {
    expect(resolveMenuEntry('/m/demo', '7', origin)).toEqual({ code: 'demo', table: '7' });
  });

  it('asks the diner to resolve conflicting table labels before opening', () => {
    expect(resolveMenuEntry('/m/demo?t=2', '3', origin)).toEqual({ error: expect.stringContaining('different tables') });
  });

  it('never carries a table from a different deployment to this one', () => {
    expect(resolveMenuEntry('https://another.example.test/m/demo?t=2', '', origin))
      .toEqual({ error: expect.stringContaining('another site') });
  });

  it.each(['', '/m/demo%', '/m/demo/item/dish', '/m/demo/extra'])('gives feedback without navigation for %s', (input) => {
    expect(resolveMenuEntry(input, '', origin)).toEqual({ error: expect.any(String) });
  });
});

it.each(['/m/demo?t=2&table=3','/m/demo?t=2&t=3'])('asks for another scan when the pasted link itself is ambiguous', link => {
  expect(resolveMenuEntry(link, '', origin)).toEqual({ error: expect.stringContaining('lists different tables') });
});
