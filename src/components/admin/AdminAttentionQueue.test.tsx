import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AdminAttentionPanel } from './AdminAttentionQueue';
import type { AdminAttentionReport } from '../../lib/adminAttention';

const handlers = {onOpen: () => {}, onViewAll: () => {}, onRetry: () => {}};
const rows: AdminAttentionReport['rows'] = [
  {id:'1',name:'Phase 2 synthetic restaurant',issues:['expired']},
  {id:'2',name:'Prototype A',issues:['no_agreement']},
  {id:'3',name:'Prototype B',issues:['no_agreement','ar_setup']},
  {id:'4',name:'Another restaurant',issues:['capacity']},
];
describe('Admin attention panel', () => {
  it('shows a single count, preserves every issue label and keeps the directory link', () => {
    const html = renderToStaticMarkup(<AdminAttentionPanel compact {...handlers} state={{kind:'ready',report:{total:3,rows:rows.slice(0,3)}}} />);
    for (const label of ['3 flagged','All restaurants','Agreement expired','No agreement assigned','AR needs an approved model']) expect(html).toContain(label);
    expect(html).not.toContain('Showing 3 of 3');
    expect(html).not.toContain('Show 0 more');
  });
  it('collapses extra rows but describes a server-capped list truthfully', () => {
    const html = renderToStaticMarkup(<AdminAttentionPanel compact {...handlers} state={{kind:'ready',report:{total:5,rows}}} />);
    expect(html).toContain('Show 1 more');
    expect(html).toContain('Another restaurant');
    expect(html).toContain('Queue limited to 4 restaurants');
    expect(html).not.toContain('<details open');
  });
  it('distinguishes empty, loading and unavailable results', () => {
    expect(renderToStaticMarkup(<AdminAttentionPanel {...handlers} state={{kind:'ready',report:{total:0,rows:[]}}} />)).toContain('No issues flagged');
    expect(renderToStaticMarkup(<AdminAttentionPanel {...handlers} state={{kind:'loading'}} />)).toContain('Checking restaurants');
    const error = renderToStaticMarkup(<AdminAttentionPanel {...handlers} state={{kind:'error'}} />);
    expect(error).toContain('Retry');
    expect(error).not.toContain('No issues flagged');
  });
});
