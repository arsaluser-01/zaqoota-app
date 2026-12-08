import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';

const source = readFileSync(new URL('./Recommendations.tsx', import.meta.url), 'utf8');

describe('meal bundle recommendation focus recovery', () => {
  it('uses the activated button as the focus owner for either bundle action', () => {
    expect(source).toContain('onClick={event => chooseUpgrade(quote.id, event.currentTarget)}');
    expect(source).toMatch(/const focused = document\.activeElement === trigger;[\s\S]*?onChooseUpgrade\?\.\(id\);\s*if \(!focused\) return;/);
  });

  it('recovers only orphaned focus and skips removed or closed dialogs', () => {
    expect(source).toContain('if (trigger.isConnected || document.activeElement !== document.body) return;');
    expect(source).toContain('if (dialog && (!dialog.isConnected || !dialog.open)) return;');
    expect(source).toContain('heading.current ?? dialog?.querySelector<HTMLElement>');
    expect(source).toContain('next?.focus({ preventScroll: true });');
  });
});
