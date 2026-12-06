import { describe, expect, it } from 'vitest';
import { isSavedRecommendationSettings } from './ownerRecommendationSettings';
import { ruleLimit } from './recommendations';

const target = { kind: 'dish', id: 'mint-tea' };
const valid = { from: null, to: target, priority: 100 };

describe('confirmed owner recommendation settings', () => {
  it('accepts a confirmed disabled plan and existing safe rules', () => {
    expect(isSavedRecommendationSettings({ enabled: false, rules: [] })).toBe(true);
    expect(isSavedRecommendationSettings({ enabled: true, rules: [valid, {
      from: { kind:'category', id:'mains' }, to: target, priority:1, excluded:false,
    }] })).toBe(true);
  });
  it('does not offer an editable empty plan for an unconfirmed response', () => {
    for (const value of [null, [], { rules: [] }, { enabled:'false', rules: [] }]) {
      expect(isSavedRecommendationSettings(value)).toBe(false);
    }
  });
  it('rejects incomplete nested rules, invalid priorities and empty references', () => {
    for (const rule of [null, {...valid, from:undefined}, {...valid, to:{...target, id:'  '}}, {...valid, priority:101}, {...valid, excluded:'true'}]) {
      expect(isSavedRecommendationSettings({ enabled:true, rules:[rule] })).toBe(false);
    }
  });
  it('retains the existing rule count limit', () => {
    expect(isSavedRecommendationSettings({ enabled:true, rules:Array.from({ length:ruleLimit+1 },()=>valid) })).toBe(false);
  });
});
