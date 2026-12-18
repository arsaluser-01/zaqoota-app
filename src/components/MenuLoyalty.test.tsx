import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../lib/supabase', () => ({ supabase: { rpc } }));

import { LoyaltyActivity, LoyaltyCardView, LoyaltyEntrySummary } from './MenuLoyalty';
import { VisitStampAwarded } from './service/CustomerVisitBill';
import { LoyaltyOperator } from './LoyaltyOperator';
import { isLoyaltyCredential, readCard, readCustomerLoyaltyHistory, operate, toMinorUnits } from '../lib/loyalty';

describe('loyalty card and operator', () => {
  it('renders responsive progress, restaurant branding and earned rewards', () => {
    const html = renderToStaticMarkup(<LoyaltyCardView restaurant="Test Kitchen" currency="PKR" balance={7}
      program={{ enabled: true, name: 'Regulars', reward: 'Free dessert', target: 5, minimum_minor: 50000, terms: '' }} />);
    expect(html).toContain('Test Kitchen');
    expect(html).toContain('7 earned stamps · 0 more');
    expect(html).toContain('Rewards available: 1');
    expect(html).toContain('PKR 500.00');
    expect(html).toContain('[overflow-wrap:anywhere]');
  });
  it('directs staff to complimentary tickets rather than checking a QR', () => {
    const html = renderToStaticMarkup(<LoyaltyOperator restaurant="restaurant" />);
    expect(html).toContain('Open Live Tickets to serve complimentary rewards');
    expect(html).not.toContain('Check code');
    expect(html).not.toContain('Confirm redemption');
  });
  it('validates v4 credentials and parses purchases without rounding', () => {
    expect(isLoyaltyCredential('31814ee4-5358-4e77-b50b-66f515372eef')).toBe(true);
    expect(isLoyaltyCredential('00000000-0000-0000-0000-000000000000')).toBe(false);
    expect(toMinorUnits('20.15')).toBe(2015);
    expect(toMinorUnits('20.159')).toBeNull();
    expect(toMinorUnits('-1')).toBeNull();
  });
  it('renders customer activity without private staff or receipt metadata', () => {
    const html = renderToStaticMarkup(<LoyaltyActivity entries={[{
      id: 'entry-1', kind: 'award', delta: 1, balance_after: 3, reward: null, created_at: '2026-11-30T12:00:00Z',
    }]} />);
    expect(html).toContain('Stamp earned');
    expect(html).toContain('+1 · Balance 3');
    expect(html).not.toContain('actor_id');
    expect(html).not.toContain('purchase_reference');
  });
  it('sends no enrollment balance or receipt amount in the staff code check', async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await readCard('kitchen', 'credential', true);
    expect(rpc).toHaveBeenLastCalledWith('loyalty_card', { p_code: 'kitchen', p_credential: 'credential', p_join: true });
    await operate('restaurant', 'one-time-key', 'check');
    expect(rpc).toHaveBeenLastCalledWith('loyalty_operate', {
      p_restaurant: 'restaurant', p_code: 'one-time-key', p_action: 'check', p_purchase_reference: null, p_purchase_minor: null,
    });
    rpc.mockResolvedValue({ data: { entries: [], has_more: false }, error: null });
    await readCustomerLoyaltyHistory('kitchen', 'credential', 2);
    expect(rpc).toHaveBeenLastCalledWith('loyalty_customer_history', { p_code: 'kitchen', p_credential: 'credential', p_page: 2 });
  });
});

describe('loyalty entry states', () => {
  const program = { enabled:true, name:'Regulars', reward:'Free dessert', target:5, minimum_minor:50000, terms:'' };
  it('offers details without inventing a guest balance or earned rewards', () => {
    const html = renderToStaticMarkup(<><LoyaltyEntrySummary program={program} memberBalance={null} />
      <LoyaltyCardView program={program} restaurant="Fixture" balance={0} joined={false} currency="PKR" /></>);
    expect(html).toMatch(/<button[^>]*>[\s\S]*Restaurant rewards[\s\S]*Free dessert[\s\S]*<\/button>/);
    expect(html).toContain('from eligible purchases');
    expect(html).not.toContain('<progress');
    expect(html).not.toContain('Rewards available');
  });
  it('distinguishes signed-in card progress from an earned reward', () => {
    const progress = renderToStaticMarkup(<LoyaltyEntrySummary program={program} memberBalance={3} />);
    const reward = renderToStaticMarkup(<LoyaltyEntrySummary program={program} memberBalance={5} />);
    expect(progress).toContain('3 of 5 stamps');
    expect(reward).toContain('You have a reward to claim');
  });
});

it('shows an earned stamp only when the paid bill reports it', () => {
  expect(renderToStaticMarkup(<VisitStampAwarded awarded={false} />)).toBe('');
  expect(renderToStaticMarkup(<VisitStampAwarded awarded />)).toContain('A loyalty stamp was awarded for this visit.');
});
