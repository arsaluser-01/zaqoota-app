import {describe, expect, it, vi} from 'vitest';
import {createModelHandler} from '../../supabase/functions/public-model-urls/handler';
import {createGalleryHandler} from '../../supabase/functions/public-gallery-urls/handler';
const id='10000000-0000-4000-8000-000000000001';
describe.each([['model',createModelHandler],['gallery',createGalleryHandler]] as const)('%s admission before lookups',(_name, factory)=>{
  it.each([['session_expired',401],['rate_limited',429],['not_found',404],['invalid',400],['unknown',503]] as const)('fails closed for %s',async(status,code)=>{
    const db={rpc:vi.fn().mockResolvedValue({data:{status}}),from:vi.fn(),storage:{from:vi.fn()}};
    const r=await factory(db,{ipHeader:'x-real-ip',secret:'x'.repeat(32)})(new Request('https://test.invalid',{method:'POST',headers:{'x-real-ip':'192.0.2.1'},body:JSON.stringify({p_code:'a',item_id:id,session_token:id})}));
    expect(r.status).toBe(code);expect(db.from).not.toHaveBeenCalled();expect(db.storage.from).not.toHaveBeenCalled();
  });
});
