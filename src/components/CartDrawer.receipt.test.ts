import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
const src=readFileSync(new URL('./CartDrawer.tsx',import.meta.url),'utf8');
const send=src.slice(src.indexOf('  async function sendTableOrder()'),src.indexOf('  return (\n    <dialog'));
it('only acknowledges accepted noncancelled batches before the optional bounded details read',()=>{
 expect(send).toMatch(/await submitTableOrder[\s\S]*?result\.status === 'unavailable'[\s\S]*?result\.status === 'limited'[\s\S]*?result\.batch\.status === 'cancelled'[\s\S]*?setSentBatch\(\{ scope: scopeKey, notice \}\);[\s\S]*?onClearCart\(\);[\s\S]*?withTableConnectionDeadline\(signal => getCustomerTableOrder\(restaurantCode, tableId, signal\), requestScope\.signal\)/);
 expect(src).toContain('!runningOrder?.batches.length && !sentNotice && tableReady');
});
it('keeps the submit lock through acknowledgement and bounds and scopes the independent status read',()=>{
 expect(send).toContain('|| inFlightTable.current ||');
 expect(send).toMatch(/inFlightTable\.current = scopeKey;[\s\S]*?await submitTableOrder[\s\S]*?await withTableConnectionDeadline[\s\S]*?finally \{ inFlightTable\.current = null;/);
 expect(send).toContain('!requestScope.signal.aborted && liveScope.current === scopeKey');
 expect(src).toContain('return () => controller.abort();');
});
