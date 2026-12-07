import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Dish3DBranding, dish3DCoBrandEnabled, isDish3DBrandingVisible } from './Dish3DBranding';

describe('restaurant-first inline 3D identity', () => {
  it('accepts only the existing explicit opt-in, never a blank or unknown mode', () => {
    expect(dish3DCoBrandEnabled('zaqoota_first')).toBe(true);
    for (const value of [undefined, null, '', 'restaurant_first', 'new_mode']) {
      expect(dish3DCoBrandEnabled(value)).toBe(false);
    }
  });

  it('places restaurant identity before an optional noninteractive platform credit', () => {
    const html = renderToStaticMarkup(<Dish3DBranding restaurantName="Arsal Staging" logoUrl="/restaurant-logo.png" brandingMode="zaqoota_first" />);
    const visibleContent = html.slice(html.indexOf('role="group"'));
    expect(visibleContent).toContain('3D preview identity');
    expect(visibleContent).toContain('src="/restaurant-logo.png"');
    expect(visibleContent).toContain('alt=""');
    expect(visibleContent.indexOf('Arsal Staging')).toBeLessThan(visibleContent.indexOf('Powered by'));
    expect(visibleContent).toContain('FoodLantern');
    expect(visibleContent).not.toContain('<a ');
    expect(visibleContent).not.toContain('animate-');
  });

  it('can show a plain restaurant name without a logo or attribution', () => {
    const html = renderToStaticMarkup(<Dish3DBranding restaurantName="میزبان" logoUrl={null} brandingMode="restaurant_first" />);
    expect(html).toContain('میزبان');
    expect(html).toContain('dir="auto"');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('FoodLantern');
    expect(renderToStaticMarkup(<Dish3DBranding restaurantName=" " logoUrl={null} brandingMode="zaqoota_first" />)).toBe('');
  });

  it('shows branding only in a ready inline viewer, not photos, empty models, or failures', () => {
    expect(isDish3DBrandingVisible('3d', true, '/ready.glb', false)).toBe(true);
    expect(isDish3DBrandingVisible('photos', true, '/ready.glb', false)).toBe(false);
    expect(isDish3DBrandingVisible('3d', false, '/ready.glb', false)).toBe(false);
    expect(isDish3DBrandingVisible('3d', true, '/ready.glb', true)).toBe(false);
    expect(isDish3DBrandingVisible('3d', true, null, false)).toBe(false);
  });
});
