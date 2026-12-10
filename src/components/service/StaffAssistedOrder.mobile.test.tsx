// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import StaffAssistedOrder from './StaffAssistedOrder';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('../../lib/supabase', () => ({ supabase: { rpc }, getPosterUrl: () => null }));

let host: HTMLDivElement | undefined;
let root: ReturnType<typeof createRoot> | undefined;
const findButton = (label: string, inNode: ParentNode = host!) => [...inNode.querySelectorAll('button')].find(x => x.textContent?.trim() === label || x.getAttribute('aria-label') === label)!;
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  rpc.mockReset();
});

async function render(compact: boolean) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({ matches: compact, addEventListener() {}, removeEventListener() {} }));
  for (const [name, impl] of [['showModal', function(this: HTMLDialogElement) { this.open = true; }], ['close', function(this: HTMLDialogElement) { this.open = false; }]] as const) {
    if (typeof HTMLDialogElement.prototype[name] === 'function') vi.spyOn(HTMLDialogElement.prototype, name).mockImplementation(impl);
    else Object.defineProperty(HTMLDialogElement.prototype, name, { configurable: true, value: impl });
  }
  rpc.mockResolvedValue({ error: null, data: { currency: 'PKR', tables: ['1','2'], categories: [], bundles: [],
    items: [{ id: 'dish', category_id: 'entrees', category_name: 'Entrees', name: 'Test dish', name_ur: null, description: null, price: 250, poster_path: null,
      order_options: [{ id: 'portion', name: 'Portion', kind: 'size', is_available: true, required: true, min_select: 1, max_select: 1,
        choices: [{ id: 'large', name: 'Large', is_available: true, price_override: 320 }] }] }] } });
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(async () => root!.render(<StaffAssistedOrder restaurant="fixture" onSubmitted={() => { throw Error('Draft should not submit'); }} />));
  return [...host.querySelectorAll('button')].find(x => x.textContent?.includes('Test dish'))!;
}

it('opens a mobile sheet with quantity pinned beside the add action and keeps submission separate', async () => {
  const dish = await render(true);
  await act(async () => dish.click());
  const sheet = host!.querySelector('dialog[open]')!;
  expect(sheet).toBeTruthy();
  const footer = sheet.querySelector('footer')!;
  const add = findButton('Add to draft', footer);
  expect(add.disabled).toBe(true);
  await act(async () => (sheet.querySelector('input[type=radio]') as HTMLInputElement).click());
  await act(async () => findButton('Increase quantity', footer).click());
  expect(add.disabled).toBe(false);
  await act(async () => add.click());
  expect(host!.querySelector('dialog[open]')).toBeNull();
  expect(host!.textContent).toContain('2 × Test dish');
  expect(host!.querySelector('select')?.disabled).toBe(true);
  expect(rpc.mock.calls.map(c => c[0])).toEqual(['get_staff_order_catalog']);
  await act(async () => dish.click());
  await act(async () => { host!.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true })); });
  expect(host!.querySelector('dialog[open]')).toBeNull();
  await act(async () => dish.click());
  expect(host!.querySelector('dialog[open]')).toBeTruthy();
});
it('keeps the selected-item controls in the desktop side panel', async () => {
  const dish = await render(false);
  await act(async () => dish.click());
  expect(host!.querySelector('dialog')).toBeNull();
  expect(host!.querySelector('aside')?.textContent).toContain('Portion');
  expect(findButton('Add selected item')).toBeTruthy();
});
