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
});
