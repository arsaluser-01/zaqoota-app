import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
const src=readFileSync(new URL('./CartDrawer.tsx',import.meta.url),'utf8');
const send=src.slice(src.indexOf('  async function sendTableOrder()'),src.indexOf('  return (\n    <dialog'));
it('only acknowledges accepted noncancelled batches before the optional bounded details read',()=>{
 expect(send).toMatch(/await submitTableOrder[\s\S]*?result\.status === 'unavailable'[\s\S]*?result\.status === 'limited'[\s\S]*?result\.batch\.status === 'cancelled'[\s\S]*?setSentBatch\(\{ scope: scopeKey, notice \}\);[\s\S]*?onAcknowledgeTableOrder\(submittedItemsRemaining\.current, \{ session_id: result\.batch\.session_id, id: result\.batch\.id \}\);[\s\S]*?withTableConnectionDeadline\(signal => getCustomerTableOrder\(restaurantCode, tableId, signal\), requestScope\.signal\)/);
 expect(src).toContain('!runningOrder?.batches.length && !sentNotice && tableReady');
});
it('keeps the submit lock through acknowledgement and bounds and scopes the independent status read',()=>{
 expect(send).toContain('|| inFlightTable.current ||');
 expect(send).toMatch(/inFlightTable\.current = scopeKey;[\s\S]*?await submitTableOrder[\s\S]*?await withTableConnectionDeadline[\s\S]*?finally \{[\s\S]*?inFlightTable\.current = null;/);
 expect(send).toContain('!requestScope.signal.aborted && liveScope.current === scopeKey');
 expect(src).toContain('controller.abort();');
});

it('reconciles only the acknowledged mounted table and skips its details refresh while closed',()=>{
 expect(send).toMatch(/mountedScope\.current !== originalScope[\s\S]*?setSentBatch\(\{ scope: scopeKey, notice \}\);[\s\S]*?onAcknowledgeTableOrder\(submittedItemsRemaining\.current, \{ session_id: result\.batch\.session_id, id: result\.batch\.id \}\);[\s\S]*?if \(liveScope\.current !== scopeKey\) return;[\s\S]*?getCustomerTableOrder/);
 expect(src).toContain('remainingSubmittedCartItems(items, submittedItemsRemaining.current)');
});
