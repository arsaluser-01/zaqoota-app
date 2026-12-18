import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createOrderQueueRefreshGate } from '../../lib/orderQueueRefresh';

const queue = readFileSync(new URL('./StaffOrderQueue.tsx', import.meta.url), 'utf8');

describe('staff order queue post-action verification', () => {
  it('rejects a read started before the mutation settled, even if it answers first', () => {
    const gate = createOrderQueueRefreshGate();
    const duringWrite = gate.begin();
    gate.invalidate();
    const afterWrite = gate.begin();
    expect(duringWrite()).toBe(false);
    expect(afterWrite()).toBe(true);
    expect(queue).toMatch(/function verifyAction\(\)[\s\S]*?refreshGate\.invalidate\(\);[\s\S]*?actionPhase\.current = 'verifying';[\s\S]*?void refresh\(\);/);
  });

  it('retains the action guard until an accepted, well-formed snapshot and retries only a queue read', () => {
    expect(queue).toMatch(/if \(!Array\.isArray\(data\?\.orders\) \|\| !Array\.isArray\(data\?\.sessions\)\) \{[\s\S]*?return;[\s\S]*?setQueue\(data as StaffQueue\);[\s\S]*?if \(actionPhase\.current === 'verifying'\) \{[\s\S]*?actionPhase\.current = null;[\s\S]*?setBusy\(null\);/);
    expect(queue).toMatch(/async function retryRefresh\(\)[\s\S]*?try \{ await refresh\(\); \}/);
    expect(queue.match(/!supabase \|\| actionPhase\.current \|\| !active\.current/g)).toHaveLength(2);
    expect(queue.match(/finally \{\s*verifyAction\(\);\s*\}/g)).toHaveLength(2);
  });

  it('remounts the queue per restaurant and role without resetting for a table filter', () => {
    expect(queue).toContain('key={JSON.stringify([props.restaurant, props.role])}');
    expect(queue).toMatch(/useLayoutEffect\(\(\) => \{\s*active\.current = true;\s*return \(\) => \{\s*active\.current = false;\s*currentRead\.current\?\.abort\(\);\s*refreshGate\.invalidate\(\);/);
  });

  it('only returns keyboard focus to the queue status when the disappearing Retry owns it', () => {
    expect(queue).toContain('if (retryButton.current && document.activeElement === retryButton.current) refreshStatus.current?.focus();');
    expect(queue).toContain('aria-disabled={retrying}');
    expect(queue).toContain('if (manualRetry.current) return;');
  });
});
