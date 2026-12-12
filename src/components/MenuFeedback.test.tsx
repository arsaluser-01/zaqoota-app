import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../lib/supabase', () => ({ supabase: { rpc } }));

import { GoogleReviewInvitation, MenuFeedback, MenuFeedbackForm } from './MenuFeedback';
import { googleReviewUrl, isFeedbackAvailable, loadFeedbackReport, submitFeedback } from '../lib/feedback';

describe('menu feedback', () => {
  beforeEach(() => rpc.mockReset());

  it('renders the shared form with mobile touch targets and no identifying fields', () => {
    const markup = renderToStaticMarkup(<MenuFeedbackForm onSubmit={async () => ({ status: 'submitted' })} />);
    expect(markup).toContain('min-h-11 min-w-11');
    expect(markup).toContain('flex max-w-xs flex-wrap');
    expect(markup.match(/aria-label="Overall experience: [1-5] out of 5 stars"/g)).toHaveLength(5);
    expect(markup).toContain('Overall experience: 5 out of 5 stars');
    expect(markup).toContain('maxLength="1000"');
    expect(markup).toContain('Add detailed ratings (optional)');
    expect(markup).not.toMatch(/type="(?:email|tel)"|name="(?:email|name|phone)"/);
  });

  it('renders the actual closure link destination only when feedback is available', () => {
    const enabled = renderToStaticMarkup(<MenuFeedback code="test-kitchen" table="07" available />);
    expect(enabled).toContain('id="restaurant-feedback"');
    expect(enabled).toContain('Leave feedback');
    expect(enabled).toContain('aria-haspopup="dialog"');
    expect(enabled).toContain('<dialog');
    expect(enabled).not.toMatch(/<dialog[^>]*\sopen(?:=|\s|>)/);
    expect(renderToStaticMarkup(<MenuFeedback code="test-kitchen" table="07" available={false} />)).toBe('');
  });

  it('links to valid direct Google review routes and omits other links', () => {
    const url = 'https://g.page/r/abc-123/review';
    expect(renderToStaticMarkup(<GoogleReviewInvitation url={url} />)).toContain('href="' + url + '"');
    expect(renderToStaticMarkup(<GoogleReviewInvitation url="https://g.page.evil.test/r/abc/review" />)).toBe('');
    expect(googleReviewUrl('https://search.google.com/local/writereview?placeid=ChIJ-test')).not.toBeNull();
    expect(googleReviewUrl('https://search.google.com/local/writereview?placeid=abc&next=https://other.test')).toBeNull();
  });

  it('sends only ratings, optional table and comment, and opaque keys to the submission API', async () => {
    rpc.mockResolvedValue({ data: { status: 'submitted' }, error: null });
    await submitFeedback('test-kitchen', '07', 'request-id', 'visit-id', {
      overall: 1, food: null, service: 2, cleanliness: null, value: null,
    }, 'Long wait');
    expect(rpc).toHaveBeenCalledExactlyOnceWith('submit_menu_feedback', {
      p_code: 'test-kitchen', p_request: 'request-id', p_visit: 'visit-id', p_table: '07',
      p_overall: 1, p_food: null, p_service: 2, p_cleanliness: null, p_value: null, p_comment: 'Long wait',
    });
  });

  it('passes disabled availability and bounds the owner page size through the server contract', async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    await expect(isFeedbackAvailable('test-kitchen')).resolves.toBe(false);
    rpc.mockResolvedValue({ data: { total: 0, rows: [] }, error: null });
    await loadFeedbackReport('restaurant-id', 7, 1, true, 2);
    expect(rpc).toHaveBeenLastCalledWith('owner_feedback_report', {
      p_restaurant: 'restaurant-id', p_days: 7, p_rating: 1, p_archived: true, p_offset: 40,
    });
  });
});
