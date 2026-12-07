import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchPricedMenu } from './offersApi';

const {rpc, readMenu}=vi.hoisted(()=>({rpc:vi.fn(),readMenu:vi.fn()}));
vi.mock('./supabase',()=>({supabase:{rpc},fetchPublicMenu:readMenu}));
const dish={id:'tea',category_id:'drinks',price:100,name:'Tea',description:'',poster_path:null,glb_path:null,usdz_path:null};
const menu={data:{restaurant:{id:'cafe',name:'Cafe'},categories:[{id:'drinks',name:'Drinks'}],items:[dish]},error:null,errorType:null};
const snapshot={as_of:'2026-12-06T09:24:00Z',refresh_at:null,discounts:[],bundles:[]};
const discount={id:'discount',title:'Tea deal',dish_id:'tea',original:100,price:75};
beforeEach(()=>{
  rpc.mockReset().mockResolvedValue({data:snapshot,error:null});
  readMenu.mockReset().mockResolvedValue(menu);
});
describe('menu availability and optional offers',()=>{
  it('still shows the basic menu when the offers request rejects',async()=>{
    rpc.mockRejectedValueOnce(new Error('Interrupted'));
    const result=await fetchPricedMenu('cafe');
    expect(result.snapshot).toBeNull();expect(result.data?.items[0].price).toBe(100);
    expect(result.errorType).toBeNull();
  });
  it('never uses attached offers data when the server reports an error',async()=>{
    rpc.mockResolvedValueOnce({data:{...snapshot,discounts:[discount]},error:{message:'Could not confirm offers'}});
    const result=await fetchPricedMenu('cafe');expect(result.snapshot).toBeNull();expect(result.data?.items[0].price).toBe(100);
  });
  it('keeps a real error distinguishable from a valid empty menu',async()=>{
    readMenu.mockRejectedValueOnce(new Error('Interrupted'));
    const result=await fetchPricedMenu('cafe');
    expect(result).toMatchObject({data:null,errorType:'network_error',snapshot:null});
    readMenu.mockResolvedValueOnce({...menu,data:{...menu.data,items:[]}});
    const empty=await fetchPricedMenu('cafe');expect(empty.data?.items).toEqual([]);expect(empty.snapshot).toEqual(snapshot);
  });
  it.each([
    {...snapshot,discounts:[null]},
    {...snapshot,discounts:[{...discount,price:null}]},
    {...snapshot,bundles:[{id:'bundle',price:50}]},
    {...snapshot,refresh_at:'tomorrow'},
  ])('keeps a malformed offer snapshot out of menu pricing',async data=>{
    rpc.mockResolvedValueOnce({data,error:null});
    const result=await fetchPricedMenu('cafe');expect(result.snapshot).toBeNull();expect(result.data?.items[0].price).toBe(100);
  });
  it('preserves current and legacy SQL discount shapes and a priced bundle',async()=>{
    const bundle={id:'tea-set',title:'Tea set',badge:null,price:150,original:200,separate:175,poster_path:null,contents:[{id:'tea',name:'Tea',quantity:2}]};
    rpc.mockResolvedValueOnce({data:{...snapshot,discounts:[discount],bundles:[bundle]},error:null});
    const legacy=await fetchPricedMenu('cafe');expect(legacy.data?.items[0].price).toBe(75);expect(legacy.snapshot?.bundles).toEqual([bundle]);
    rpc.mockResolvedValueOnce({data:{...snapshot,discounts:[{...discount,kind:'percent',amount:25}]},error:null});
    expect((await fetchPricedMenu('cafe')).data?.items[0].offer).toMatchObject({kind:'percent',amount:25});
  });
  it('does not query offers for the demo and retains not-found without a price snapshot',async()=>{
    const demo=await fetchPricedMenu('demo');expect(demo.snapshot).toBeNull();expect(rpc).not.toHaveBeenCalled();
    readMenu.mockResolvedValueOnce({data:null,error:'Menu not found',errorType:'not_found'});
    const missing=await fetchPricedMenu('unknown');expect(missing).toMatchObject({data:null,errorType:'not_found',snapshot:null});
  });
});

describe('base menu response integrity before pricing',()=>{
  it.each([
    {items:[null]},
    {items:[{...dish,price:null}]},
    {items:[{...dish,name_ur:22}]},
    {categories:[null]},
    {items:[{...dish,order_options:[{id:'size',choices:null}]}]},
    {items:[{...dish,order_options:[{id:'size',choices:[null]}]}]},
  ])('does not publish an incomplete menu or a verified pricing snapshot',data=>{
    readMenu.mockResolvedValueOnce({...menu,data:{...menu.data,...data}});
    return expect(fetchPricedMenu('cafe')).resolves.toMatchObject({data:null,snapshot:null,errorType:'server_error'});
  });
  it('retains a genuine zero price, nullable description, and numeric legacy IDs',async()=>{
    readMenu.mockResolvedValueOnce({...menu,data:{...menu.data,categories:[{id:1,name:'Drinks'}],
      items:[{...dish,id:2,category_id:1,price:0,description:null,name_ur:null}]}});
    const got=await fetchPricedMenu('cafe');
    expect(got.data?.items[0]).toMatchObject({id:2,price:0,description:null});
    expect(got.snapshot).toEqual(snapshot);
  });
});

describe('published listings without a category',()=>{
  it('shows a category-free restaurant and keeps diner item IDs unchanged',async()=>{
    readMenu.mockResolvedValueOnce({...menu,data:{...menu.data,categories:[],items:[{...dish,category_id:null}]}});
    const result=await fetchPricedMenu('cafe');
    expect(result.errorType).toBeNull();
    const category=result.data?.categories[0];
    expect(category).toMatchObject({name:'Other items',name_ur:'دیگر آئٹمز'});
    expect(result.data?.items[0]).toMatchObject({id:dish.id,category_id:category?.id,price:100});
  });
  it('keeps existing groups and handles a conflict with the display category ID',async()=>{
    const id='__foodlantern_other_items__';
    const categories=[...menu.data.categories,{id,name:'Existing'}];
    const ungrouped={...dish,id:'uncategorized',category_id:null};
    readMenu.mockResolvedValueOnce({...menu,data:{...menu.data,categories,items:[dish,ungrouped]}});
    const result=await fetchPricedMenu('cafe');
    expect(result.data?.categories.slice(0,2)).toEqual(categories);
    const other=result.data?.categories.at(-1);
    expect(other?.id).not.toBe(id);
    expect(result.data?.items.map(item=>item.category_id)).toEqual(['drinks',other?.id]);
    expect(ungrouped.category_id).toBeNull();
  });
  it('continues to reject missing or non-null invalid category values',async()=>{
    for (const category_id of [undefined,{},'',false]) {
      readMenu.mockResolvedValueOnce({...menu,data:{...menu.data,items:[{...dish,category_id}]}});
      await expect(fetchPricedMenu('cafe')).resolves.toMatchObject({data:null,errorType:'server_error',snapshot:null});
    }
  });
});
