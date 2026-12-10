import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,test,vi} from 'vitest';
import AdminGuestDiagnostics, {guestSetupLabel} from './AdminGuestDiagnostics';
import {AdminRestaurantSections} from './AdminRestaurantSections';
vi.mock('../../lib/supabase', () => ({supabase:null}));

test('shows dedicated rewards and feedback setup disclosures without guessing status',()=>{
 const html=renderToStaticMarkup(<AdminGuestDiagnostics restaurant="test" onAccessLost={()=>{}} />);
 expect(html).toContain('Guest experience');
 expect(html).toContain('Loyalty program setup');
 expect(html).toContain('Private ratings and public review link');
 expect(html.match(/<details/g)).toHaveLength(3);
 expect(html).toContain('Not checked');
 expect(html).not.toContain('Edit settings');
});
test('distinguishes disabled, not configured, unchecked and unavailable states',()=>{
 expect(guestSetupLabel(false,'ready')).toBe('Off');
 expect(guestSetupLabel(true,'ready')).toBe('On');
 expect(guestSetupLabel(null,'ready')).toBe('Not configured');
 expect(guestSetupLabel(null,'checking')).toBe('Checking');
 expect(guestSetupLabel(null,'unchecked')).toBe('Not checked');
 expect(guestSetupLabel(false,'unavailable')).toBe('Unavailable');
});
test('pairs each restaurant tab with a focusable tool panel and defers unopened contents',()=>{
 const html=renderToStaticMarkup(<AdminRestaurantSections sections={{
  catalog:'C',orders:'O',reports:'R',guest:'G',support:'S',billing:'B',
 }} />);
 expect(html).toContain('Rewards &amp; feedback');
 const ids=[...html.matchAll(/aria-controls="([^"]+)"/g)].map(match=>match[1]);
 expect(ids).toHaveLength(6);
 for(const id of ids) expect(html).toContain('id="'+id+'"');
 expect(html.match(/role="tabpanel"/g)).toHaveLength(6);
 expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
 expect(html.match(/ hidden=""/g)).toHaveLength(5);
});
