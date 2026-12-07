import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect,it,vi } from 'vitest';
import AdminOrderValue from './AdminOrderValue';

it('labels order value separately from payments and offers explicit 7- and 30-day periods',()=>{
  const rpc=vi.fn();
  const html=renderToStaticMarkup(<AdminOrderValue restaurant="50000000-0000-4000-8000-000000000002" client={{rpc}} onAccessLost={vi.fn()}/>);
  expect(html).toContain('In-app order value');
  expect(html).toContain('do not show payments collected');
  expect(html).toContain('Last 7 days');
  expect(html).toContain('Last 30 days');
  expect(rpc).not.toHaveBeenCalled();
});
