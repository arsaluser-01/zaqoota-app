import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./OwnerPromotionsSection.tsx', import.meta.url), 'utf8');

describe('owner promotion keyboard and accessible-name wiring', () => {
  it('uses the shared native dialog lifecycle with explicit heading, initial focus and Escape behavior', () => {
    expect(source).toContain("activateModal(dialogRef.current, '[data-promotion-title]', '[data-add-promotion]')");
    expect(source).toMatch(/<dialog\s+ref=\{dialogRef\}\s+aria-modal="true"\s+aria-labelledby=\{createId \+ '-heading'\}/);
    expect(source).toContain("onCancel={event => { event.preventDefault(); if (!isSubmitting) setIsModalOpen(false); }}");
    expect(source).toContain('aria-label="Close promotion form"');
  });

  it('associates text fields and leaves the native file picker in keyboard order', () => {
    for (const field of ['title', 'subtitle']) {
      expect(source).toContain("htmlFor={createId + '-" + field + "'}");
      expect(source).toContain("id={createId + '-" + field + "'}");
    }
    const fileInput = source.match(/<input\s+type="file"[\s\S]*?\/>/)?.[0];
    expect(fileInput).toContain("aria-labelledby={createId + '-image-label'}");
    expect(fileInput).toContain('className="sr-only"');
    expect(fileInput).not.toContain('className="hidden"');
    expect(source).toContain('focus-within:outline');
  });

  it('announces errors inside the active native modal, not only on the inert background', () => {
    const form = source.slice(source.indexOf('<dialog'), source.indexOf('</dialog>'));
    expect(form).toContain('{errorMsg && <p role="alert"');
  });

  it('requires a banner image, because the database refuses a promotion without one', () => {
    expect(source).toContain('Banner Image *');
    expect(source).toContain('!newTitle.trim() || !newImagePath}');
    expect(source.indexOf('if (!newImagePath) {')).toBeLessThan(source.indexOf('await createOwnerPromotion('));
    expect(source).toContain('if (!newImagePath) {');
  });
});
