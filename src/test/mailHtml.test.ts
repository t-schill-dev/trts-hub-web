import { describe, expect, it } from 'vitest';
import { mailFrameDocument, sanitizeMailHtml } from '../lib/mailHtml';

describe('sanitizing the HTML of an email', () => {
  it('keeps text, links and basic formatting and opens links in a new tab', () => {
    const r = sanitizeMailHtml('<p>Hello <b>there</b> <a href="https://x.test/a">link</a></p><ul><li>one</li></ul>', false);
    expect(r.html).toContain('<b>there</b>');
    expect(r.html).toContain('href="https://x.test/a"');
    expect(r.html).toContain('target="_blank"');
    expect(r.html).toContain('rel="noopener noreferrer"');
    expect(r.html).toContain('<li>one</li>');
  });
  it('removes scripts, event handlers, forms, frames and unsafe links', () => {
    const r = sanitizeMailHtml('<script>alert(1)</script><p onclick="x()">a</p><form action="/x"><input name="q"></form><iframe src="https://e.test"></iframe><a href="javascript:alert(1)">bad</a><style>body{display:none}</style>', true);
    expect(r.html).not.toMatch(/script|onclick|<form|<input|<iframe|javascript:|<style/i);
    expect(r.html).toContain('bad');
  });
  it('cuts anything that can fetch out of inline style', () => {
    const r = sanitizeMailHtml('<p style="color:red;background:url(https://t.test/p.gif)">x</p>', true);
    expect(r.html).toContain('color:red');
    expect(r.html).not.toContain('url(');
  });
  it('holds back pictures from other sites until allowed, and counts them', () => {
    const html = '<img src="https://t.test/p.gif" alt="logo"><img src="cid:abc"><img src="data:image/png;base64,AAAA">';
    const hidden = sanitizeMailHtml(html, false);
    expect(hidden.blockedImages).toBe(1);
    expect(hidden.html).not.toContain('t.test');
    expect(hidden.html).not.toContain('cid:');
    expect(hidden.html).toContain('data:image/png');
    const shown = sanitizeMailHtml(html, true);
    expect(shown.blockedImages).toBe(0);
    expect(shown.html).toContain('https://t.test/p.gif');
  });
  it('the frame page blocks everything but pictures, and only loads web pictures when allowed', () => {
    expect(mailFrameDocument('<p>x</p>', false)).toContain("img-src data:;");
    expect(mailFrameDocument('<p>x</p>', true)).toContain('img-src https: data:;');
    expect(mailFrameDocument('<p>x</p>', true)).toContain("default-src 'none'");
  });
});
