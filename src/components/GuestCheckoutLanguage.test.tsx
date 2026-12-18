import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { CheckoutMethodPicker } from './WhatsAppCheckout';
import { MenuLanguageProvider, getMenuCopy } from '../lib/menuCopy';

it('renders Urdu checkout method controls without changing the choice values', () => {
  const html = renderToStaticMarkup(<MenuLanguageProvider language="ur">
    <CheckoutMethodPicker modes={['takeaway', 'delivery']} mode="takeaway" table={null} disabled={false} onChange={() => {}} />
  </MenuLanguageProvider>);
  expect(html).toContain('آرڈر کی قسم');
  expect(html).toContain('ڈیلیوری');
  expect(html).toContain('value="takeaway"');
  expect(getMenuCopy('ur')('Your account')).toBe('آپ کا اکاؤنٹ');
});
