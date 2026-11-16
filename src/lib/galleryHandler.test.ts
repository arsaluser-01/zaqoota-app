import {describe,expect,it,vi} from 'vitest';
import {createGalleryHandler} from '../../supabase/functions/public-gallery-urls/handler';
const rid='10000000-0000-4000-8000-000000000001',iid='20000000-0000-4000-8000-000000000002';
function setup({foreign=false,archived=false,draft=false}={}){
 const rows:any={restaurants:[{id:rid,public_code:'a',is_published:!draft}],menu_items:[{id:iid,restaurant_id:foreign?'other':rid,is_available:true,is_archived:archived}],item_photos:[{id:'p',restaurant_id:rid,item_id:iid,storage_path:`${rid}/${iid}/p.jpg`,sort_order:1}]};
 const sign=vi.fn().mockResolvedValue({data:[{signedUrl:'signed'}],error:null});
 const db={rpc:vi.fn().mockResolvedValue({data:{status:'allowed'},error:null}),storage:{from:()=>({createSignedUrls:sign})},from:(table:string)=>{let r=rows[table].map((x:any)=>table==='menu_items'?{...x,restaurant:rows.restaurants.find((a:any)=>a.id===x.restaurant_id)}:x);const q:any={select:()=>q,eq:(k:string,v:any)=>{r=r.filter((x:any)=>k.split('.').reduce((a,b)=>a?.[b],x)===v);return q;},maybeSingle:async()=>({data:r[0],error:null}),order:()=>q,limit:async()=>({data:r,error:null})};return q;}};
 const call=()=>createGalleryHandler(db,{ipHeader:'x-real-ip',secret:'x'.repeat(32)})(new Request('https://test.invalid',{method:'POST',headers:{'x-real-ip':'192.0.2.1'},body:JSON.stringify({p_code:'a',item_id:iid,session_token:rid})}));return{call,sign};
}
describe('gallery preserves publication and tenant checks',()=>{
 it.each([{foreign:true},{archived:true},{draft:true}])('does not sign invisible/foreign photos',async fixture=>{const{call,sign}=setup(fixture);expect((await call()).status).toBe(404);expect(sign).not.toHaveBeenCalled();});
 it('keeps selected gallery ordering and 15-minute private signing',async()=>{const{call,sign}=setup();expect((await call()).status).toBe(200);expect(sign).toHaveBeenCalledWith([`${rid}/${iid}/p.jpg`],900);});
});
