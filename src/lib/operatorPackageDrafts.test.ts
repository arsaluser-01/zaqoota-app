import { describe, expect, it } from 'vitest';
import { draftFields, emptyPackageDraft, fromPackageVersion, parseDraftCatalog, validDraftReceipt } from './operatorPackageDrafts';

const valid = { ...emptyPackageDraft, code:' TEST_1 ', name:'Example package', monthly:'123.45', dishes:'10', ar:'2', reason:'Operator trial' };
const row = { id:'a0000000-0000-0000-0000-000000000001', code:'test_1', version:1, name:'Example package',
  monthly_price_paisa:12345, setup_price_paisa:0, standard_model_price_paisa:300000, dish_limit:10, ar_limit:2, published_at:null };
describe('package draft records', () => {
  it('keeps exact minor units and allows only fields intended for a draft', () => {
    expect(draftFields(valid)).toEqual({ args: { p_code:'test_1', p_name:'Example package', p_monthly:12345,
      p_setup:0, p_model:300000, p_dishes:10, p_ar:2, p_reason:'Operator trial' } });
  });
  it.each([['monthly','1.001'],['monthly','-1'],['model','1e5'],['setup','10000000.01'],['ar','11'],['dishes','3.2'],['code','toggle-feature!'],['reason','']])('rejects invalid %s = %s', (field, value) => {
    expect(draftFields({ ...valid, [field]: value })).toHaveProperty('error');
  });
  it('resets audit reason when making a new draft from a prior version', () => {
    expect(fromPackageVersion(row)).toEqual({ ...valid, code:'test_1', reason:'', setup:'0.00', model:'3000.00' });
  });
  it('fails closed on malformed receipts or reports instead of inventing an empty catalog', () => {
    expect(validDraftReceipt(row)).toBe(true);
    expect(validDraftReceipt({ ...row, version:0 })).toBe(false);
    expect(() => parseDraftCatalog({ latest:[{ ...row, dish_limit:'999' }], history:[] })).toThrow();
    expect(() => parseDraftCatalog({ latest:[], history:[row] })).toThrow();
    expect(parseDraftCatalog({ latest:[row], history:[] }).latest).toEqual([row]);
  });
});
