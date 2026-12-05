import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// A step row is focusable only so the page can scroll to it. Clicking it must not draw a frame.
describe('step rows', () => {
  it('draw no focus frame (the controls inside keep theirs)', () => {
    const css = readFileSync(new URL('../portal.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.task:focus, \.task:focus-visible \{ outline: none; \}/);
    expect(css).not.toMatch(/\.task:focus \{[^}]*outline: 3px/);
  });
});
