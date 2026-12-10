// @vitest-environment jsdom
import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect, test, vi} from 'vitest';
import {MenuVisitShortcuts} from './MenuVisitShortcuts';
import {LoyaltyEntrySummary} from './MenuLoyalty';
import {MenuFeedback} from './MenuFeedback';

test('the browse toolbar renders only available features', () => {
  expect(renderToStaticMarkup(<MenuVisitShortcuts rewards={false} feedback={false} />)).toBe('');
  const onlyFeedback = renderToStaticMarkup(<MenuVisitShortcuts rewards={false} feedback />);
  expect(onlyFeedback).toContain('href="#restaurant-feedback"');
  expect(onlyFeedback).not.toContain('href="#restaurant-loyalty"');
  expect(renderToStaticMarkup(<MenuVisitShortcuts rewards feedback={false} />)).toContain('href="#restaurant-loyalty"');
});

test('the closed rewards card previews the actual reward or stamp progress', () => {
  const program = {enabled:true, name:'Test club', target:5, reward:'Free lemonade', minimum_minor:0, terms:''};
  expect(renderToStaticMarkup(<LoyaltyEntrySummary program={program} memberBalance={null} />)).toContain('Free lemonade');
  expect(renderToStaticMarkup(<LoyaltyEntrySummary program={program} memberBalance={2} />)).toContain('2 of 5 stamps');
  expect(renderToStaticMarkup(<LoyaltyEntrySummary program={program} memberBalance={5} />)).toContain('You have a reward to claim');
});

test('rewards opens the real disclosure without joining and feedback opens without changing its label', async () => {
  const previous = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT:true});
  const outer = document.body.appendChild(document.createElement('div'));
  const root = createRoot(outer);
  const events = vi.fn();
  window.addEventListener('foodlantern:show-visit-stamp', events);
  outer.addEventListener('click', event => event.preventDefault());
  try {
    await act(async()=>root.render(<><MenuVisitShortcuts rewards feedback />
      <details id="restaurant-loyalty"><summary>Restaurant rewards</summary>Card</details>
      <MenuFeedback code="fixture" available table={null}/></>));
    const rewards = outer.querySelector<HTMLDetailsElement>('details')!;
    const trigger = outer.querySelector<HTMLButtonElement>('#restaurant-feedback button')!;
    const region = document.getElementById(trigger.getAttribute('aria-controls')!)!;
    expect(trigger.textContent).toContain('Leave feedback');
    expect(region.hidden).toBe(true);
    await act(async()=>outer.querySelector<HTMLAnchorElement>('a[href="#restaurant-loyalty"]')!.click());
    expect(rewards.open).toBe(true);
    expect(document.activeElement).toBe(rewards.querySelector('summary'));
    expect(events).not.toHaveBeenCalled();
    await act(async()=>outer.querySelector<HTMLAnchorElement>('a[href="#restaurant-feedback"]')!.click());
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(trigger.textContent).toContain('Leave feedback');
    expect(region.hidden).toBe(false);
  } finally {
    await act(async()=>root.unmount());
    outer.remove();
    window.removeEventListener('foodlantern:show-visit-stamp', events);
    Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT:previous});
  }
});
