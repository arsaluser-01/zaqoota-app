import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';

it('mounts QR input state by restaurant identity rather than the dashboard tab',()=>{
  const panel=readFileSync(new URL('./OwnerQrSection.tsx',import.meta.url),'utf8');
  expect(panel).toMatch(/<RestaurantQrSection key={restaurant\.id} restaurant={restaurant} \/>/);
  expect(panel.indexOf('const RestaurantQrSection:')).toBeLessThan(panel.indexOf('const [tableInput, setTableInput]'));
});
