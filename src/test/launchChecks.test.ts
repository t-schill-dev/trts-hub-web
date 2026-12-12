import { describe, expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';
import headers from '../../public/_headers?raw';
import robots from '../../public/robots.txt?raw';

describe('launch checks', () => {
  it('keeps the portal out of search engines', () => {
    expect(indexHtml).toMatch(/<meta name="robots" content="noindex, nofollow"/);
    expect(headers).toMatch(/X-Robots-Tag: noindex, nofollow/);
    expect(robots).toMatch(/Disallow: \//);
  });
});
