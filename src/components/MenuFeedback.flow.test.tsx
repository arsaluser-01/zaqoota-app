// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../lib/supabase', () => ({ supabase: { rpc } }));
import { MenuFeedback } from './MenuFeedback';
import { OwnerFeedbackSection } from './owner/OwnerFeedbackSection';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const url = 'https://g.page/r/valid-qa-link/review';
let box: HTMLElement, root: ReturnType<typeof createRoot>;
beforeEach(() => {
  box = document.createElement('div'); document.body.appendChild(box);
  root = createRoot(box); rpc.mockReset(); sessionStorage.clear();
});
afterEach(async () => { await act(async () => { root.unmount(); }); box.remove(); });
const button = (name: string) => Array.from(box.querySelectorAll('button')).find(b => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === name)!;
async function click(name: string) { await act(async () => { button(name).click(); }); }
async function mount() { await act(async () => { root.render(<MenuFeedback code="qa-kitchen" table="2" />); }); }
async function select(rating: number) {
  await mount(); await click('Leave feedback');
  expect(button('Send feedback').disabled).toBe(true);
  await click('Overall experience: '+rating+' out of 5 stars');
  expect(button('Send feedback').disabled).toBe(false);
}
it.each([1,5])('offers the same optional public review after a private %s-star rating', async rating => {
  rpc.mockResolvedValueOnce({data:true,error:null}).mockResolvedValueOnce({data:{status:'submitted',google_review_url:url},error:null});
  await select(rating); await click('Send feedback');
  expect(rpc.mock.calls[1]).toEqual(['submit_menu_feedback',expect.objectContaining({p_table:'2',p_overall:rating})]);
  expect(box.querySelector('a')?.href).toBe(url);
  expect(box.querySelector('[role="status"]')?.textContent).toContain('Thanks');
  expect(document.activeElement).toBe(box.querySelector('[role="status"]'));
});
it('keeps the rating and request identity when the guest retries after a network failure',async () => {
  rpc.mockResolvedValueOnce({data:true,error:null}).mockRejectedValueOnce(new Error('temporary'))
     .mockResolvedValueOnce({data:{status:'submitted'},error:null});
  await select(3); await click('Send feedback');
  expect(box.querySelector('[role="alert"]')?.textContent).toContain('could not be sent');
  expect(button('Overall experience: 3 out of 5 stars').getAttribute('aria-pressed')).toBe('true');
  await click('Send feedback');
  expect(rpc.mock.calls[1]).toEqual(rpc.mock.calls[2]);
  expect(box.querySelector('[role="status"]')?.textContent).toContain('Thanks');
  expect(box.querySelector('a')).toBeNull();
});
it('does not show a form or attempt any write when collection is disabled', async () => {
  rpc.mockResolvedValueOnce({data:false,error:null}); await mount();
  expect(box.textContent).toBe('');
  expect(rpc).toHaveBeenCalledExactlyOnceWith('feedback_available',{p_code:'qa-kitchen'});
});

it('marks a synthetic comment reviewed, archives it, and restores it through the owner controls',async () => {
  let archived = false, reviewed = false;
  rpc.mockImplementation(async (name, parameters) => {
    if (name === 'owner_feedback_settings') return {data:{enabled:true,google_review_url:url},error:null};
    if (name === 'owner_feedback_report') {
      const visible = Boolean(parameters.p_archived) === archived;
      return {data:{overall: visible ? 2 : null,food:null,service:null,cleanliness:null,value:null,total:visible ? 1 : 0,
        distribution:[0,visible ? 1 : 0,0,0,0],rows:visible?[{id:'qa-comment',overall:2,comment:'Synthetic dinner feedback',table_label:'2',created_at:'2026-12-06T00:00:00Z',reviewed_at:reviewed?'2026-12-06T00:01:00Z':null}]:[]},error:null};
    }
    if (name === 'update_owner_feedback') {
      reviewed ||= parameters.p_action === 'review';
      if (parameters.p_action === 'archive') archived = true;
      if (parameters.p_action === 'restore') archived = false;
      return {data:true,error:null};
    }
    throw Error(name);
  });
  await act(async () => { root.render(<OwnerFeedbackSection restaurantId="qa-restaurant" />); });
  expect(box.textContent).toContain('Synthetic dinner feedback');
  await click('Mark reviewed');
  expect(button('Mark unread')).toBeTruthy();
  await click('Archive');
  expect(box.textContent).not.toContain('Synthetic dinner feedback');
  const folder = Array.from(box.querySelectorAll('select')).find(s=>s.value==='inbox')!;
  await act(async () => { folder.value='archived'; folder.dispatchEvent(new Event('change',{bubbles:true})); });
  expect(box.textContent).toContain('Synthetic dinner feedback');
  await click('Restore');
  expect(box.textContent).not.toContain('Synthetic dinner feedback');
  expect(rpc.mock.calls.filter(([name])=>name==='update_owner_feedback').map(([,p])=>[p.p_restaurant,p.p_feedback,p.p_action])).toEqual([
    ['qa-restaurant','qa-comment','review'],['qa-restaurant','qa-comment','archive'],['qa-restaurant','qa-comment','restore'],
  ]);
});

it('owner preview confirms without writing any feedback',async () => {
  rpc.mockImplementation(async name => {
    if (name === 'owner_feedback_settings') return {data:{enabled:true,google_review_url:url},error:null};
    if (name === 'owner_feedback_report') return {data:{overall:null,food:null,service:null,cleanliness:null,value:null,total:0,distribution:[0,0,0,0,0],rows:[]},error:null};
    throw Error(name);
  });
  await act(async () => { root.render(<OwnerFeedbackSection restaurantId="qa-restaurant" />); });
  await act(async () => { Array.from(box.querySelectorAll('summary')).find(s=>s.textContent?.includes('Preview customer'))!.click(); });
  await click('Overall experience: 1 out of 5 stars');
  await click('Preview confirmation');
  expect(box.textContent).toContain('Preview complete. No feedback was saved.');
  expect(rpc.mock.calls.map(([name])=>name).sort()).toEqual(['owner_feedback_report','owner_feedback_settings']);
});
