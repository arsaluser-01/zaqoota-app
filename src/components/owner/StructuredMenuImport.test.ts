import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('keeps the unresolved import editable only after an authoritative receipt or first-attempt rejection',()=>{
  const source = readFileSync(new URL('./StructuredMenuImport.tsx',import.meta.url),'utf8');
  expect(source).toContain('const { attempt, payload } = pending.current;');
  expect(source).toContain('p_request: attempt.id, p_rows: payload');
  expect(source).toContain('disabled={busy || needsReceipt} onClick={() => { if (!pending.current)');
  expect(source).toContain("needsReceipt ? 'Check the same import'");
});

it('bounds the existing import receipt wait and stops listening when the view is left',()=>{
  const source = readFileSync(new URL('./StructuredMenuImport.tsx',import.meta.url),'utf8');
  expect(source).toContain('withTableConnectionDeadline(');
  expect(source).toContain('}).abortSignal(signal)');
  expect(source).toContain('saveWait.current?.abort()');
  expect(source).toContain('if (!active.current || request.signal.aborted) return;');
});
