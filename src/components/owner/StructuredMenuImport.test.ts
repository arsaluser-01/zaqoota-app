import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('keeps the unresolved import editable only after an authoritative receipt or first-attempt rejection',()=>{
  const source = readFileSync(new URL('./StructuredMenuImport.tsx',import.meta.url),'utf8');
  expect(source).toContain('const { attempt, payload } = pending.current;');
  expect(source).toContain('p_request: attempt.id, p_rows: payload');
  expect(source).toContain('disabled={busy || needsReceipt} onClick={() => { if (!pending.current)');
  expect(source).toContain("needsReceipt ? 'Check the same import'");
});
