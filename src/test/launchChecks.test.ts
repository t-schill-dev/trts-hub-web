import { describe, expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';
import headers from '../../public/_headers?raw';
import robots from '../../public/robots.txt?raw';

// Launch checks that need no browser (Phase 8, code only): the placeholder search, the wording rules and
// the "stay out of search engines" settings (R13).
const sources = import.meta.glob<string>(['../**/*.ts', '../**/*.vue', '!../test/**', '!../contract/**'], { query: '?raw', import: 'default', eager: true });
const entries = Object.entries(sources);

describe('launch checks', () => {
  it('searches the files it is meant to search', () => {
    expect(entries.length).toBeGreaterThan(40);
  });

  it('has no placeholder text left in the screens', () => {
    // The HTML attribute placeholder="..." is fine; leftover filler text is not.
    const banned = [/lorem ipsum/i, /\bTODO\b/, /\bFIXME\b/, /\bTBD\b/, /your name here/i, /replace me/i, /change me/i, /\bfoo@/i];
    for (const [f, src] of entries) for (const b of banned) expect(`${f}: ${b.test(src)}`).toBe(`${f}: false`);
  });

  it('uses no em dash in any screen text', () => {
    for (const [f, src] of entries) expect(`${f}: ${src.includes('—')}`).toBe(`${f}: false`);
  });

  it('never shows "rejected" or "denied" to a client', () => {
    const client = entries.filter(([f]) => /views\/client|components\/(Requirements|ThisWeek|ClientInvoices|Deliverables|Discussion)|copy\/client/.test(f));
    expect(client.length).toBeGreaterThan(3);
    for (const [f, src] of client) {
      // comments that explain the rule may use the word; text a person reads may not
      const text = src.split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
      expect(`${f}: ${/\brejected\b|\bdenied\b/i.test(text)}`).toBe(`${f}: false`);
    }
  });

  it('keeps the portal out of search engines', () => {
    expect(indexHtml).toMatch(/<meta name="robots" content="noindex, nofollow"/);
    expect(headers).toMatch(/X-Robots-Tag: noindex, nofollow/);
    expect(robots).toMatch(/Disallow: \//);
  });
});
