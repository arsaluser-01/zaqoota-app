import { describe, expect, it } from 'vitest';
import { adminDirectoryPageOffset, readAdminControls, adminLocation, adminOverviewFilter, readAdminLocation, restaurantIdValid } from './adminNavigation';
const id='50000000-0000-4000-8000-000000000003';
describe('Admin URL navigation',()=>{
 it('preserves list search/page through details, back, forward and refresh',()=>{
   const list=adminLocation('Biryani & burgers',50,null);
   const detail=adminLocation('Biryani & burgers',50,id);
   const entries=[list,detail,list];
   for(const index of [1,0,1,2]) {
     const state=readAdminLocation(entries[index].split('?')[1]??'');
     expect(state.search).toBe('Biryani & burgers');expect(state.offset).toBe(50);
     expect(state.restaurant).toBe(index===1?id:null);
   }
 });
 it('always creates same-site absolute Admin routes, including hostile inputs',()=>{
   for(const value of ['https://evil.invalid','//evil.invalid','javascript:alert(1)'])
     expect(new URL(adminLocation(value,0,null),'https://app.invalid').origin).toBe('https://app.invalid');
 });
 it('bounds pagination/search and rejects invalid IDs before a backend query',()=>{
   expect(readAdminLocation('?offset=-1').offset).toBe(0);
   expect(readAdminLocation('?offset=999999999').offset).toBe(0);
   expect(readAdminLocation('?offset=49').offset).toBe(25);
   expect(readAdminLocation('?search='+ 'a'.repeat(101)).search).toHaveLength(100);
   expect(restaurantIdValid(id)).toBe(true);expect(restaurantIdValid('invalid')).toBe(false);
 });
 it('preserves other list controls when entering and leaving details',()=>{
   const detail=adminLocation('name',25,id,'?status=expired&sort=name');
   expect(detail).toContain('status=expired');expect(detail).toContain('sort=name');
   expect(adminLocation('name',25,null,detail.split('?')[1])).not.toContain('restaurant=');
 });
 it('opens a portfolio total with no hidden directory search or filters', () => {
   expect(adminOverviewFilter('active')).toEqual({ view: 'restaurants', status: 'active', publication: 'all', search: '', sort: 'newest' });
   expect(adminOverviewFilter('all').status).toBe('all');
 });
});

it('defaults invalid bookmark filters instead of retrying an impossible report request', () => {
  expect(readAdminControls('?view=restaurants&publication=deleted&status=unknown&sort=unknown')).toEqual({
    view:'restaurants',publication:'all',status:'all',sort:'newest',
  });
  expect(readAdminControls('?view=restaurants&publication=draft&status=expired&sort=renewal')).toEqual({
    view:'restaurants',publication:'draft',status:'expired',sort:'renewal',
  });
});

it.each([[50,25,0],[50,26,25],[50,51,50],[25,0,0],[0,0,0],[50,'not a count',50]])(
  'recovers a page beyond the end: offset %s total %s becomes %s',
  (offset,total,result)=>expect(adminDirectoryPageOffset(offset,total)).toBe(result),
);
