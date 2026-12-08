import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { feedbackPageSize, lastFeedbackPage } from '../../lib/feedback';

vi.mock('../../lib/supabase', () => ({ supabase: null }));

describe('owner feedback page boundary', () => {
  it('uses the report offset size and clamps empty and exact-multiple result counts', () => {
    expect(feedbackPageSize).toBe(20);
    expect([0, 1, 20, 21, 40, 41].map(lastFeedbackPage)).toEqual([0, 0, 0, 1, 1, 2]);
  });

  it('rechecks an out-of-range active response with the current report filters before showing rows', () => {
    const source = readFileSync(new URL('./OwnerFeedbackSection.tsx', import.meta.url), 'utf8');
    expect(source).toMatch(/loadFeedbackReport\(restaurantId, days, rating, archived, page\)[\s\S]*?if \(!current\) return;[\s\S]*?const lastPage = lastFeedbackPage\(result\.total\);\s*if \(lastPage < page\) \{\s*setPage\(lastPage\);\s*return;\s*\}\s*setLoaded\(\{ key, report: result \}\)/);
  });
});
