import { describe, expect, it } from 'vitest';
import { qrPrintFilename, qrPrintFaceLayout, qrPrintLanguageCopy, qrPrintLayout, qrPrintPdf, type QrPrintFormat } from './qrPrintDesign';

describe('table QR print designs', () => {
  it('keeps the actual card and unfolded stand dimensions and aligns the folds', () => {
    const card = qrPrintLayout('card');
    expect([card.width, card.height]).toEqual([90, 112]);
    const stand = qrPrintLayout('stand');
    expect([stand.width, stand.height]).toEqual([94, 257]);
    expect(stand.foldAt).toEqual([12, 112, 212]);
    expect(stand.foldAt[2] - stand.foldAt[1]).toBe(stand.face);
    expect(stand.height - stand.foldAt[2]).toBe(45);
  });

  it.each<[QrPrintFormat, number, number]>([['card', 90, 112], ['stand', 94, 257]])(
    'uses the exact %s page dimensions for the PDF and artwork',
    async (format, width, height) => {
      const canvas = {
        width: Math.round(width * 300 / 25.4),
        height: Math.round(height * 300 / 25.4),
        toBlob: (encode: (blob: Blob) => void) => encode(new Blob([new Uint8Array([255, 216, 255, 217])], { type: 'image/jpeg' })),
      } as unknown as HTMLCanvasElement;
      const pdf = await qrPrintPdf(canvas, format);
      expect(pdf.type).toBe('application/pdf');
      const text = await pdf.text();
      const w = (width * 72 / 25.4).toFixed(3);
      const h = (height * 72 / 25.4).toFixed(3);
      expect(text).toContain(`/MediaBox [0 0 ${w} ${h}]`);
      expect(text).toContain(`q ${w} 0 0 ${h} 0 0 cm /Card Do Q`);
    }
  );

  it.each<[QrPrintFormat, number]>([['card',49],['stand',44]])(
    'keeps the %s QR away from the bilingual prompt, table label and brand endorsement',
    (format, expectedSize) => {
      const {face} = qrPrintLayout(format);
      const {qrY, qrSize, labelY, footerY} = qrPrintFaceLayout(face);
      expect(qrSize).toBe(expectedSize);
      expect(qrY).toBeGreaterThan(labelY+3.7);
      expect(qrY+qrSize).toBeLessThan(footerY-3.2);
      expect(footerY+3.2).toBeLessThan(face);
    }
  );

  it('uses only English by default and shapes the Urdu subtitle right-to-left for bilingual print', () => {
    expect(qrPrintLanguageCopy('english')).toEqual({ subtitle: 'Explore our digital menu', direction: 'ltr' });
    expect(qrPrintLanguageCopy('bilingual')).toEqual({ subtitle: 'مینو دیکھنے کے لیے اسکین کریں', direction: 'rtl' });
  });

  it('generates safe format-specific filenames without changing the QR label', () => {
    expect(qrPrintFilename('Cafe 2', 'Patio / 2', 'stand')).toBe('Cafe-2-table-Patio-2-stand.pdf');
    expect(qrPrintFilename('Cafe', '../', 'card')).toBe('Cafe-table-qr-card.pdf');
    expect(qrPrintFilename('Cafe','1','card','english')).toBe('Cafe-table-1-card-en.pdf');
    expect(qrPrintFilename('Cafe','1','stand','bilingual')).toBe('Cafe-table-1-stand-en-ur.pdf');
  });
});
