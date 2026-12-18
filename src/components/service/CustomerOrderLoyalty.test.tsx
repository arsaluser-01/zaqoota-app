import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it,vi} from 'vitest';
import {CustomerOrderStatusContent} from './CustomerOrderStatus';
import {LoyaltyCardView} from '../MenuLoyalty';
vi.mock('../../lib/supabase',()=>({supabase:null,customerSupabase:null}));
const program={enabled:true,name:'Test rewards',target:5,reward:'Sample dessert',minimum_minor:15000,terms:''};
it('offers an enabled loyalty card only after positively verified closure and does not imply that a stamp was earned',()=>{
 const render=(kind:'closed-visit'|'empty', loyaltyAvailable:boolean)=>renderToStaticMarkup(
   <CustomerOrderStatusContent {...{status:{kind},loyaltyAvailable}}/>);
 const closed=render('closed-visit',true);
 expect(closed).toContain('href="#restaurant-loyalty"');
 expect(closed).toContain('Your table visit has closed.');
 expect(closed).not.toContain('Closing the table does not verify payment or award loyalty stamps.');
 expect(closed).not.toContain('A loyalty stamp was awarded');
 expect(render('closed-visit',false)).not.toContain('#restaurant-loyalty');
 expect(render('empty',true)).not.toContain('#restaurant-loyalty');
});
it('explains automatic earning for joined and unjoined diners without claiming it occurred',()=>{
 for(const joined of [false,true]){
  const html=renderToStaticMarkup(<LoyaltyCardView program={program} restaurant="Fixture" balance={0} currency="PKR" joined={joined}/>);
  expect(html).toContain('An eligible visit earns a stamp automatically once staff confirm payment.');
  expect(html).not.toContain('Stamp earned');
  expect(html).toContain('150.00');
 }
});
