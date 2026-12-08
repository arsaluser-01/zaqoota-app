import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const component = readFileSync(new URL('./AdminListingReports.tsx', import.meta.url), 'utf8');

describe('listing report inbox pagination', () => {
  it('keeps page controls independently mounted and packages all page announcements in one status region', () => {
    expect(component).toContain('{open && hasPager && <nav');
    expect(component).toContain("if(page.total>25)setHasPager(true);");
    expect(component).toContain('{open && <p className="text-sm" role="status">{pageStatus}</p>}');
    expect(component).toContain("{open && state.kind==='ready' && (");
  });

  it('keeps page controls focusable but prevents reads while the page is unknown or at either boundary', () => {
    expect(component).toContain("const previousAvailable=state.kind==='ready'&&offset>0");
    expect(component).toContain("const nextAvailable=state.kind==='ready'&&offset+25<state.page.total&&offset<100000");
    expect(component).toMatch(/aria-disabled=\{!previousAvailable\}[\s\S]*?if\(previousAvailable\)load\(offset-25\)/);
    expect(component).toMatch(/aria-disabled=\{!nextAvailable\}[\s\S]*?if\(nextAvailable\)load\(offset\+25\)/);
  });
});

it('keeps a focused Retry control available while the same report page refreshes', () => {
  expect(component).toContain("state.kind==='error' || retrying");
  expect(component).toContain("aria-disabled={state.kind!=='error'}");
  expect(component).toContain("if(state.kind==='error'){setRetrying(true);load(offset);}");
});

it('restores disclosure focus only when the disappearing Retry is still focused', () => {
  expect(component).toContain('ref={disclosure}');
  expect(component).toContain('ref={retryButton}');
  expect(component).toMatch(/if\(retryButton\.current===document\.activeElement\)disclosure\.current\?\.focus\(\);\s*setRetrying\(false\);\s*setState\(\{kind:'ready',page\}\);/);
});
