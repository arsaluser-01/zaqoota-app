import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { OwnerMenuImport, readImportAvailability } from './OwnerMenuImport';
import { StructuredMenuImport } from './StructuredMenuImport';

vi.mock('../../lib/supabase', () => ({ supabase: null }));
vi.mock('../../lib/menuImportFiles', () => ({ prepareMenuFiles: vi.fn(), validateMenuFiles: vi.fn() }));

describe('owner import entry points', () => {
  it('offers a separate bilingual structured template and never claims a parsed document is verified', () => {
    const html = renderToStaticMarkup(<StructuredMenuImport restaurantId="r" existing={[]} onImported={vi.fn()} />);
    expect(html).toContain('Import version 1 JSON with bilingual names and descriptions');
    expect(html).toContain('This workflow does not call an AI service');
    expect(html).toContain('Saved dishes remain unavailable');
    expect(html).toContain('Choose a JSON file');
    expect(html).toContain('Validate and preview');
    expect(html).not.toContain('Approve and save');
  });

  it('holds PDF and photo controls behind a feature-availability check', () => {
    const html = renderToStaticMarkup(<OwnerMenuImport restaurantId="r" existing={[]} categories={[]} onImported={vi.fn()} />);
    expect(html).toContain('PDF and photo menu import');
    expect(html).toContain('Checking availability');
    expect(html).not.toContain('Extract menu');
    expect(html).not.toContain('Import approved dishes');
  });
});

it('keeps the PDF and photo import review locked until the existing receipt can be confirmed', () => {
  const source = readFileSync(new URL('./OwnerMenuImport.tsx', import.meta.url), 'utf8');
  expect(source).toContain('withTableConnectionDeadline(');
  expect(source).toContain('p_request: confirmation.id, p_rows: confirmation.rows');
  expect(source).toContain('structuredImportRejection(error, needsReceipt)');
  expect(source).toContain('disabled={Boolean(progress) || needsReceipt}');
  expect(source).toContain("needsReceipt ? 'Check the same import'");
});

it('distinguishes confirmed disabled, demo and live import availability', () => {
  expect(readImportAvailability({ enabled: false, mocked: true }, null)).toBe('disabled');
  expect(readImportAvailability({ enabled: true, mocked: true }, null)).toBe('demo');
  expect(readImportAvailability({ enabled: true, mocked: false }, null)).toBe('ready');
});

it('never treats a failed or malformed availability response as a valid status', () => {
  expect(readImportAvailability({ enabled: false, mocked: true }, Error('offline'))).toBe('unknown');
  expect(readImportAvailability({ enabled: true }, null)).toBe('unknown');
  expect(readImportAvailability({ enabled: 'true', mocked: false }, null)).toBe('unknown');
  expect(readImportAvailability(null, null)).toBe('unknown');
});
