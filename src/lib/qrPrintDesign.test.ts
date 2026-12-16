import { describe, expect, it } from 'vitest';
import { qrPrintFilename, qrPrintLayout } from './qrPrintDesign';

describe('table QR print designs', () => {
  it('keeps card and stand within one A4 sheet and correctly aligns the stand folds', () => {
    const card = qrPrintLayout('card');
    expect([card.width,card.height]).toEqual([90,112]);
    const stand = qrPrintLayout('stand');
    expect(stand.foldAt).toEqual([12,112,212]);
    expect(stand.foldAt[2] - stand.foldAt[1]).toBe(stand.face);
    expect(stand.y + stand.height).toBeLessThan(297);
    expect(stand.x + stand.width).toBeLessThan(210);
  });
  it('generates safe format-specific filenames without changing the QR label', () => {
    expect(qrPrintFilename('Cafe 2','Patio / 2','stand')).toBe('Cafe-2-table-Patio-2-stand-a4.pdf');
    expect(qrPrintFilename('Cafe','../','card')).toBe('Cafe-table-qr-card-a4.pdf');
  });
});
