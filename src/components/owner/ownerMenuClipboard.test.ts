import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyOwnerMenuLink } from './ownerMenuClipboard';

afterEach(() => vi.unstubAllGlobals());

describe('owner menu clipboard', () => {
  const url = 'https://menu.example/m/demo';

  it('reports success only when clipboard writing succeeds', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    expect(await copyOwnerMenuLink(url, null)).toBe(true);
    expect(writeText).toHaveBeenCalledWith(url);
  });

  it.each([undefined, { writeText: vi.fn().mockRejectedValue(new Error('denied')) }])(
    'selects the current visible address on unavailable or denied clipboard',
    async clipboard => {
      vi.stubGlobal('navigator', { clipboard });
      const input = { value: url, isConnected: true, focus: vi.fn(), select: vi.fn() };
      expect(await copyOwnerMenuLink(url, input)).toBe(false);
      expect(input.focus).toHaveBeenCalledOnce();
      expect(input.select).toHaveBeenCalledOnce();
    },
  );

  it('does not focus an address that changed while copying', async () => {
    vi.stubGlobal('navigator', {});
    const input = { value: 'https://menu.example/m/another', isConnected: true, focus: vi.fn(), select: vi.fn() };
    expect(await copyOwnerMenuLink(url, input)).toBe(false);
    expect(input.focus).not.toHaveBeenCalled();
  });
});
