import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {unlistedTableBatchNumber} from '../lib/cart';
const src=readFileSync(new URL('./CartDrawer.tsx',import.meta.url),'utf8');
const send=src.slice(src.indexOf('  async function sendTableOrder()'),src.indexOf('  return (\n    <dialog'));
const receipt = {scope: 'restaurant/table-1', session_id: 'visit-1', id: 'batch-1', batch_no: 1};
it('shows a neutral send receipt only while the acknowledged batch is missing from the live list', () => {
 expect(src).toContain('unlistedTableBatchNumber(sentBatch, scopeKey, runningOrder)');
 expect(src).toContain('tr("Order batch {count} sent.", { count: sentBatchNumber })');
 expect(src).not.toContain('will confirm it shortly');
 expect(unlistedTableBatchNumber(receipt, receipt.scope, null)).toBe(1);
 expect(unlistedTableBatchNumber(receipt, receipt.scope, {session_id: 'visit-1', batches: [{id: 'other-batch'}]})).toBe(1);
 for (const status of ['submitted', 'confirmed', 'served', 'cancelled']) {
  const batch = {id: 'batch-1', status};
  expect(unlistedTableBatchNumber(receipt, receipt.scope, {session_id: 'visit-1', batches: [batch]})).toBeNull();
 }
});
it('does not share receipts across tables or mistake another visit for the acknowledged batch', () => {
 expect(unlistedTableBatchNumber(receipt, 'restaurant/table-2', null)).toBeNull();
 expect(unlistedTableBatchNumber(receipt, receipt.scope, {session_id: 'visit-2', batches: [{id: 'batch-1'}]})).toBe(1);
 expect(unlistedTableBatchNumber(null, receipt.scope, null)).toBeNull();
});
it('only acknowledges accepted noncancelled batches before the optional bounded details read',()=>{
 expect(send).toMatch(/await submitTableOrder[\s\S]*?result\.status === 'unavailable'[\s\S]*?result\.status === 'limited'[\s\S]*?result\.batch\.status === 'cancelled'[\s\S]*?setSentBatch\(\{ scope: scopeKey, session_id: result\.batch\.session_id, id: result\.batch\.id, batch_no: result\.batch\.batch_no \}\);[\s\S]*?onAcknowledgeTableOrder\(submittedItemsRemaining\.current, \{ session_id: result\.batch\.session_id, id: result\.batch\.id \}\);[\s\S]*?withTableConnectionDeadline\(signal => getCustomerTableOrder\(restaurantCode, tableId, signal\), requestScope\.signal\)/);
 expect(src).toContain('!runningOrder?.batches.length && !sentNotice && tableReady');
});
it('keeps the submit lock through acknowledgement and bounds and scopes the independent status read',()=>{
 expect(send).toContain('|| inFlightTable.current ||');
 expect(send).toMatch(/inFlightTable\.current = scopeKey;[\s\S]*?await submitTableOrder[\s\S]*?await withTableConnectionDeadline[\s\S]*?finally \{[\s\S]*?inFlightTable\.current = null;/);
 expect(send).toContain('!requestScope.signal.aborted && liveScope.current === scopeKey');
 expect(src).toContain('controller.abort();');
});

it('reconciles only the acknowledged mounted table and skips its details refresh while closed',()=>{
 expect(send).toMatch(/mountedScope\.current !== originalScope[\s\S]*?setSentBatch\(\{ scope: scopeKey, session_id: result\.batch\.session_id, id: result\.batch\.id, batch_no: result\.batch\.batch_no \}\);[\s\S]*?onAcknowledgeTableOrder\(submittedItemsRemaining\.current, \{ session_id: result\.batch\.session_id, id: result\.batch\.id \}\);[\s\S]*?if \(liveScope\.current !== scopeKey\) return;[\s\S]*?getCustomerTableOrder/);
 expect(src).toContain('remainingSubmittedCartItems(items, submittedItemsRemaining.current)');
});
