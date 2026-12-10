import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect, test, vi} from 'vitest';
import {MenuVisitShortcuts} from './MenuVisitShortcuts';
import {LoyaltyEntrySummary} from './MenuLoyalty';
vi.mock('../lib/supabase', () => ({ supabase: null }));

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
