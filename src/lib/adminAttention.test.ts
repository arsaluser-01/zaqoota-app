import { describe, expect, it, vi } from 'vitest';
import { parseAdminAttention, readAdminAttention } from './adminAttention';
import { adminOverviewFilter, readAdminControls, readAdminLocation } from './adminNavigation';

const row = { id:'50000000-0000-4000-8000-000000000003', name:'Synthetic café', issues:['expired','ar_setup'] };
describe('admin attention queue', () => {
  it('distinguishes a real empty result from an error', () => {
    expect(parseAdminAttention({ total:0, rows:[] })).toEqual({ total:0, rows:[] });
    expect(() => parseAdminAttention({ total:1, rows:[] })).toThrow();
  });
  it('retains the restaurant link and its distinct issue codes', () => {
    expect(parseAdminAttention({ total:1, rows:[row] })).toEqual({ total:1, rows:[row] });
  });
  it.each([
    {...row, id:'not-a-uuid'},
    {...row, name:' '},
    {...row, issues:[]},
    {...row, issues:['unknown']},
    {...row, issues:['expired','expired']},
  ])('does not render an incomplete or unknown entry %#', invalid => {
    expect(() => parseAdminAttention({ total:1, rows:[invalid] })).toThrow();
  });
  it('rejects duplicate IDs and accepts the explicitly capped preview', () => {
    expect(() => parseAdminAttention({ total:2, rows:[row,row] })).toThrow();
    const rows = Array.from({length:20}, (_,i) => ({...row,id:row.id.slice(0,-2)+i.toString(16).padStart(2,'0')}));
    expect(parseAdminAttention({ total:29, rows }).total).toBe(29);
  });
  it('makes one queue-specific read and surfaces a failed read', async () => {
    const rpc=vi.fn().mockResolvedValueOnce({data:{total:1,rows:[row]},error:null}).mockResolvedValueOnce({data:null,error:{code:'42501'}});
    await expect(readAdminAttention({rpc})).resolves.toEqual({total:1,rows:[row]});
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('get_operator_attention',undefined);
    await expect(readAdminAttention({rpc})).rejects.toThrow(/MFA/);
  });
  it('View all requests the unfiltered first directory page', () => {
    const p = new URLSearchParams('?search=foo&publication=draft&status=expired&sort=name&offset=25&restaurant='+row.id);
    for (const [key,val] of Object.entries(adminOverviewFilter('all'))) p.set(key,val);
    p.delete('offset');
    p.delete('restaurant');
    expect(readAdminControls(p.toString())).toEqual({view:'restaurants',publication:'all',status:'all',sort:'newest'});
    expect(readAdminLocation(p.toString())).toEqual({search:'',offset:0,restaurant:null});
  });
});
