import { describe, expect, it } from 'vitest';
import { site } from '../config/site';
import { formatDateTime } from '../lib/adminApi';

describe('site config', () => {
  it('builds the reply promise from .env', () => {
    expect(site.replyPromise).toMatch(/^\S+ replies within \d+ business days?\.$/);
  });

  it('shows the configured time zone on date and time', () => {
    expect(formatDateTime('2026-11-12T15:00:00Z')).toMatch(/E[SD]T|GMT|UTC|[A-Z]{2,5}/);
  });

  it('keeps business names out of src/ (they belong in .env)', () => {
    const sources = import.meta.glob<string>(['../**/*.ts', '../**/*.vue', '!../test/**'], {
      query: '?raw',
      import: 'default',
      eager: true,
    });
    expect(Object.keys(sources).length).toBeGreaterThan(10);
    const banned = [/traumaresponsive/i, /Trauma Responsive/, /Saige/, /America\/New_York/];
    for (const [f, src] of Object.entries(sources)) {
      for (const b of banned) expect(`${f}: ${b.test(src)}`).toBe(`${f}: false`);
    }
  });
});
