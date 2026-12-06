import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DishOptionsDialog } from './DishOptionsDialog';
import type { MenuItem } from '../types/menu';

const item: MenuItem = {
  id:'tea',category_id:'drinks',name:'Tea',description:'',price:100,poster_path:null,glb_path:null,usdz_path:null,
  order_options:[{id:'size',name:'Size',kind:'size',required:true,min_select:1,max_select:1,is_available:true,
    choices:[{id:'large',name:'Large',is_available:true,price_override:125}]}],
};
const render = (quantity?: number) => renderToStaticMarkup(<DishOptionsDialog item={item}
  quantity={quantity} onClose={()=>{}} onAdd={()=>{}}/>);

describe('configured guest order quantity', () => {
  it('keeps the quantity and extended total visible while configuring several portions', () => {
    const html=render(3);
    expect(html).toMatch(/3\s*×\s*Rs 125/);
    expect(html).toContain('Rs 375');
    expect(html).toContain('Add 3 to order preview');
  });

  it('keeps the existing unit price for one portion', () => {
    const html=render();
    expect(html).toContain('Estimated each');
    expect(html).toContain('Rs 125');
    expect(html).toContain('Add to order preview');
  });
});

it('renders a native dialog that can open above an existing dish modal', () => {
  const html=render(3);
  expect(html).toContain('<dialog');
  expect(html).toContain('aria-labelledby="dish-options-title"');
  expect(html).toContain('data-options-close="true"');
});
