import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const order = readFileSync(new URL('./StaffAssistedOrder.tsx', import.meta.url), 'utf8');

describe('assisted catalog recovery', () => {
  it('separates interrupted catalog reads from a confirmed empty list', () => {
    expect(order).toMatch(/if \(error \|\| !Array\.isArray\(data\?\.tables\)[\s\S]*?setCatalogError\('Could not load the menu for your assigned restaurant\.'\)/);
    expect(order).toMatch(/catch \{\s*if \(active\) \{ setCatalog\(null\); setCatalogError\([\s\S]*?finally \{\s*if \(active\) setLoading\(false\);/);
    expect(order).toMatch(/loading \|\| catalogError \? [\s\S]*?: !catalog \|\| catalog\.tables\.length === 0/);
  });

  it('keeps keyboard retry available but single-flight and rechecks the same scope', () => {
    expect(order).toContain('}, [restaurant, catalogAttempt]);');
    expect(order).toMatch(/aria-disabled=\{loading\}[\s\S]*?if \(loading\) return;[\s\S]*?setCatalogAttempt\(attempt => attempt \+ 1\)/);
    expect(order).toContain("!catalogError && document.activeElement === document.body");
  });
});
