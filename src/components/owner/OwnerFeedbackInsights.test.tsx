import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { FeedbackRatingDetails, FeedbackReportCards } from './OwnerFeedbackSection';

// This suite renders UI in Node without a browser client or any RPC.
vi.mock('../../lib/supabase', () => ({ supabase: null }));

const report = { total: 25, overall: 4.3, food: null, cleanliness: 4.5, service: 4, value: null,
  distribution: [0, 1, 2, 5, 17], rows: [] };
const response = { id: 'synthetic', overall: 4 as const, food: null, service: 4 as const,
  cleanliness: null, value: 2 as const, reviewed_at: null, comment: null, table_label: null,
  created_at: '2026-12-07T18:00:00Z' };

describe('owner feedback insights', () => {
  it('identifies aggregate scope and exposes actual rating counts as filters', () => {
    const html = renderToStaticMarkup(<FeedbackReportCards report={report} rating={null} onRating={vi.fn()} />);
    expect(html).toContain('across all result pages');
    expect(html).toContain('Filter 5-star feedback: 17 submissions');
    expect(html).not.toContain('Clear rating filter');
  });
  it('does not show unselected ratings as if counts from a filtered report were global zeros', () => {
    const html = renderToStaticMarkup(<FeedbackReportCards report={{...report,total:17,distribution:[0,0,0,0,17]}} rating={5} onRating={vi.fn()} />);
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('Clear rating filter');
    expect(html).not.toContain('Filter 1-star');
  });
  it('shows only explicitly rated categories and collapses when none were provided', () => {
    const html = renderToStaticMarkup(<FeedbackRatingDetails row={response} />);
    expect(html).toContain('Service');
    expect(html).toContain('Value for money');
    expect(html).not.toContain('Food quality');
    expect(html).not.toContain('Cleanliness');
    expect(renderToStaticMarkup(<FeedbackRatingDetails row={{...response,service:null,value:null}} />)).toBe('');
  });
});
