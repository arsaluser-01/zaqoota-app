import { expect, it, vi } from 'vitest';
import { parseCatalogReview, readCatalogReview } from './adminCatalogReview';

const restaurant='50000000-0000-4000-8000-000000000003';
const row={id:'50000000-0000-4000-8000-000000000004',name:'Synthetic soup',name_ur:'سوپ',description:null,description_ur:null,price:19.99,has_poster:true,photo_count:1,ar:'approved'};
const report={restaurant_id:restaurant,published:true,total:1,public_code:'synthetic',currency:'PKR',rows:[row]};
it('keeps both languages, exact displayed amount and media state, not raw storage details',()=>{
  const x=parseCatalogReview({...report,rows:[{...row,storage_path:'discard-me'}]},restaurant,0);
  expect(x.rows).toEqual([row]);
});
it('distinguishes a valid empty published menu from an unpublished one',()=>{
  expect(parseCatalogReview({...report,total:0,rows:[]},restaurant,0).published).toBe(true);
  expect(parseCatalogReview({restaurant_id:restaurant,published:false,total:0,rows:[]},restaurant,0).published).toBe(false);
});
it.each([
  {...report,restaurant_id:row.id},
  {...report,rows:[]},
  {...report,published:false},
  {...report,total:2,rows:[row,row]},
  {...report,rows:[{...row,photo_count:-1}]},
  {...report,rows:[{...row,ar:'unexpected'}]},
])('rejects incomplete or mismatched data %#',bad=>expect(()=>parseCatalogReview(bad,restaurant,0)).toThrow());
it('treats an out-of-range page as empty without changing the count',()=>{
  expect(parseCatalogReview({...report,rows:[]},restaurant,25).total).toBe(1);
});
it('scopes search and page to the chosen restaurant',async()=>{
  const rpc=vi.fn().mockResolvedValue({data:report,error:null});
  await expect(readCatalogReview({rpc},restaurant,'سوپ',0)).resolves.toMatchObject({total:1});
  expect(rpc).toHaveBeenCalledWith('get_operator_catalog_review',{p_restaurant:restaurant,p_search:'سوپ',p_offset:0});
});
