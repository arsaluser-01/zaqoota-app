import { expect,it,vi } from 'vitest';
import { isListingReportCategory, parseListingReportPage, readListingReportPage, sendListingReport, writeListingHold, type Report } from './listingReports';
const id='50000000-0000-4000-8000-000000000003',item='50000000-0000-4000-8000-000000000004';
const report={id,item_id:item,item_name:'Synthetic listing',item_description:null,category:'prohibited',created_at:'2026-12-07T19:00:00Z'};
it('sends selected reason, exact item and request and trusts only known server receipts',async()=>{
  const rpc=vi.fn().mockResolvedValueOnce({data:{status:'received'},error:null}).mockResolvedValueOnce({data:null,error:null});
  await expect(sendListingReport({rpc},'fixture',item,id,'prohibited')).resolves.toBe('received');
  expect(rpc).toHaveBeenCalledWith('submit_listing_report',{p_code:'fixture',p_item:item,p_request:id,p_category:'prohibited'});
  await expect(sendListingReport({rpc},'fixture',item,id,'prohibited')).rejects.toThrow(/not confirmed/);
});
it('does not treat arbitrary reason names as valid',()=>{
  expect(isListingReportCategory('unsafe')).toBe(true);
  expect(isListingReportCategory('__proto__')).toBe(false);
});
it('strips identity from the inbox payload and prevents mismatched restaurant display',()=>{
  expect(parseListingReportPage({restaurant_id:id,total:1,rows:[{...report,reporter_id:item}]},id,0)).toEqual({total:1,rows:[report]});
  expect(()=>parseListingReportPage({restaurant_id:item,total:1,rows:[report]},id,0)).toThrow();
  expect(()=>parseListingReportPage({restaurant_id:id,total:1,rows:[]},id,0)).toThrow();
});
it('reads a scoped empty inbox as an empty result',async()=>{
  const rpc=vi.fn().mockResolvedValue({data:{restaurant_id:id,total:0,rows:[]},error:null});
  await expect(readListingReportPage({rpc},id,0)).resolves.toEqual({total:0,rows:[]});
  expect(rpc).toHaveBeenCalledWith('get_operator_listing_reports',{p_restaurant:id,p_offset:0});
});
it('redacts decision actor metadata and fails closed on incomplete or unordered moderation history',()=>{
  const decision={version:2,action:'lift',reason:'Corrected the public listing.',created_at:report.created_at};
  const page=(row:object)=>({restaurant_id:id,total:1,rows:[{...report,...row}]});
  expect(parseListingReportPage(page({listing_exists:true,decisions:[{...decision,operator_id:item}]}),id,0).rows[0].decisions).toEqual([decision]);
  expect(()=>parseListingReportPage(page({listing_exists:true,decisions:[decision,decision]}),id,0)).toThrow(/history/);
  expect(()=>parseListingReportPage(page({listing_exists:true}),id,0)).toThrow(/history/);
});
it('binds a moderation decision to its report and version and requires a matching receipt',async()=>{
  const rpc=vi.fn().mockResolvedValueOnce({data:{status:'recorded',version:2},error:null})
    .mockResolvedValueOnce({data:{status:'recorded',version:1},error:null})
    .mockResolvedValueOnce({data:{status:'changed'},error:null});
  const caseReport={...report,category:'prohibited',listing_exists:true,
    decisions:[{version:1,action:'hold',reason:'Under review.',created_at:report.created_at}]} satisfies Report;
  const send=()=>writeListingHold({rpc},id,caseReport,item,'lift','  Reviewed correction.  ');
  await expect(send()).resolves.toBe('recorded');
  expect(rpc).toHaveBeenCalledWith('set_operator_listing_hold',{p_restaurant:id,p_item:item,p_report:id,p_request:item,p_version:1,p_action:'lift',p_reason:'Reviewed correction.'});
  await expect(send()).rejects.toThrow(/not confirmed/);
  await expect(send()).resolves.toBe('changed');
});
