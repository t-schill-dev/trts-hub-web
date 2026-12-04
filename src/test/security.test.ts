import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SecurityView from '../views/admin/SecurityView.vue';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
beforeEach(() => setActivePinia(createPinia()));
afterEach(() => vi.restoreAllMocks());

const one = { id: 'f1', name: 'Phone app', confirmed: true, createdAt: '2026-12-01T10:00:00Z', lastUsedAt: null };
const two = { ...one, id: 'f2', name: 'Passwords app' };

describe('Security tab', () => {
  it('lists authenticators and will not offer to remove the only one', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(200, { authenticators: [one] }));
    const w = mount(SecurityView);
    await flushPromises();
    expect(w.text()).toContain('Phone app');
    expect(w.text()).toContain('cannot be removed');
    expect(w.findAll('button').find((b) => b.text() === 'Remove')!.attributes('disabled')).toBeDefined();
  });

  it('adds one: name, QR code, then a correct code', async () => {
    const calls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
      const path = String(url);
      calls.push(`${init?.method ?? 'GET'} ${path}`);
      if (path === '/api/admin/security/authenticators' && init?.method === 'POST')
        return json(200, { factorId: 'f2', qrCode: 'data:image/svg+xml;utf8,qr', secret: 'KEY999' });
      if (path === '/api/admin/security/authenticators/confirm') return json(200, { ok: true });
      return json(200, { authenticators: calls.some((c) => c.includes('confirm')) ? [one, two] : [one] });
    });
    const w = mount(SecurityView);
    await flushPromises();
    await w.findAll('button').find((b) => b.text() === 'Add an authenticator')!.trigger('click');
    await w.get('#sec-name').setValue('Passwords app');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(w.text()).toContain('KEY999');
    await w.get('#sec-code').setValue('123456');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(calls).toContain('POST /api/admin/security/authenticators/confirm');
    expect(w.text()).toContain('is added');
    expect(w.text()).toContain('Passwords app');
  });

  it('asks before removing and then removes', async () => {
    const calls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
      calls.push(`${init?.method ?? 'GET'} ${String(url)}`);
      return json(200, init?.method === 'DELETE' ? { ok: true } : { authenticators: [one, two] });
    });
    const w = mount(SecurityView);
    await flushPromises();
    await w.findAll('button').find((b) => b.text() === 'Remove')!.trigger('click');
    expect(calls.some((c) => c.startsWith('DELETE'))).toBe(false);
    await w.findAll('button').find((b) => b.text() === 'Yes, remove it')!.trigger('click');
    await flushPromises();
    expect(calls).toContain('DELETE /api/admin/security/authenticators/f1');
  });
});
