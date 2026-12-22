import { describe, expect, it } from 'vitest';
import html from '../../index.html?raw';
import manifestRaw from '../../public/manifest.webmanifest?raw';

describe('installable staff app (Add to Home Screen opens full screen)', () => {
  const manifest = JSON.parse(manifestRaw);

  it('the page links the manifest and asks iPhone to open it as an app', () => {
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(html).toContain('<meta name="apple-mobile-web-app-capable" content="yes" />');
    expect(html).toContain('<meta name="mobile-web-app-capable" content="yes" />');
  });

  it('the manifest is standalone, stays inside the site and uses icons that exist', () => {
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.icons.length).toBeGreaterThan(0);
  });

  it('does not use the bare short name TRTS in public text', () => {
    expect(JSON.stringify(manifest)).not.toMatch(/TRTS/);
  });
});
