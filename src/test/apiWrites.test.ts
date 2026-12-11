import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { api } from '../lib/api';

afterEach(() => vi.restoreAllMocks());

describe('api writes', () => {
  it('sends a JSON body with a DELETE that has nothing to send, because the server refuses anything else', async () => {
    let seen: RequestInit | undefined;
    vi.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => {
      seen = init;
      return Promise.resolve(new Response('{"ok":true}', { status: 200, headers: { 'Content-Type': 'application/json' } }));
    });
    await api('/me/files/abc', { method: 'DELETE' }, z.object({ ok: z.boolean() }));
    expect((seen?.headers as Record<string, string>)['Content-Type']).toBe('application/json');
    expect(seen?.body).toBe('{}');
  });

  it('sends nothing with a GET', async () => {
    let seen: RequestInit | undefined;
    vi.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => {
      seen = init;
      return Promise.resolve(new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }));
    });
    await api('/me/files');
    expect(seen?.body).toBeUndefined();
  });
});
