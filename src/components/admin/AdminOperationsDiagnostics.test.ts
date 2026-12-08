import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
const source=readFileSync(new URL('./AdminOperationsDiagnostics.tsx',import.meta.url),'utf8');
describe('operations diagnostics recovery',()=>{
 it('preserves and distinguishes its same-restaurant last confirmed snapshot during an ordinary refresh',()=>{
   expect(source).toContain('snapshot?.restaurant === restaurant ? snapshot.data : null');
   expect(source).toMatch(/function check\(\) \{[\s\S]*?if \(status === 'loading'\) return;[\s\S]*?if \(!supabase\) \{\s*setStatus\('error'\)/);
   expect(source).toContain('Showing the last confirmed snapshot.');
   expect(source).toContain("aria-disabled={status === 'loading'}");
 });
 it('drops the snapshot when the existing access-loss recheck is triggered',()=>{
   expect(source).toMatch(/includes\(e\?\.code\)\) \{\s*setSnapshot\(null\);\s*onAccessLost\(\)/);
 });
});
