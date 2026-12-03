import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminView from '../views/AdminView.vue';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

beforeEach(() => setActivePinia(createPinia()));
afterEach(() => vi.restoreAllMocks());

function mountAdmin(needsSecondStep: boolean) {
  const session = useSession();
  session.me = { role: 'admin', email: 'owner@trts.example', needsSecondStep };
  return mount(AdminView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
}

describe('admin second step', () => {
  it('offers first-time setup, shows the QR code, then confirms the code', async () => {
    const calls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
      const path = String(url);
      calls.push(`${init?.method ?? 'GET'} ${path}`);
      if (path === '/api/admin/mfa') return json(200, { enrolled: false, secondStepDone: false });
      if (path === '/api/admin/mfa/enroll') return json(200, { factorId: 'f1', qrCode: 'data:image/svg+xml;utf8,qr', secret: 'KEY123' });
      if (path === '/api/admin/mfa/verify') return json(200, { ok: true });
      if (path === '/api/admin/clients') return json(200, { clients: [] });
      return json(200, { role: 'admin', email: 'owner@trts.example', needsSecondStep: false, staffRole: 'owner' });
    });
    const w = mountAdmin(true);
    await flushPromises();
    expect(w.text()).toContain('Set up my authenticator');

    await w.get('button').trigger('click');
    await flushPromises();
    expect(w.get('img').attributes('alt')).toBe('Authenticator setup QR code');
    expect(w.text()).toContain('KEY123');

    await w.get('#mfa-code').setValue('123456');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(calls).toContain('POST /api/admin/mfa/verify');
    expect(w.text()).toContain('All clients');
  });

  it('only asks for the code when an authenticator is already set up', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(200, { enrolled: true, secondStepDone: false }));
    const w = mountAdmin(true);
    await flushPromises();
    expect(w.find('img').exists()).toBe(false);
    expect(w.text()).toContain('Enter the 6-digit code from your authenticator app.');
  });

  it('keeps the code in the box and explains a wrong one', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
      String(url).endsWith('/verify') ? json(401, { error: 'invalid_code' }) : json(200, { enrolled: true, secondStepDone: false }),
    );
    const w = mountAdmin(true);
    await flushPromises();
    await w.get('#mfa-code').setValue('000000');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(w.get('[role="alert"]').text()).toContain('That code did not work');
    expect((w.get('#mfa-code').element as HTMLInputElement).value).toBe('000000');
  });

  it('shows the finished state straight away at aal2', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(200, { clients: [] }));
    const w = mountAdmin(false);
    await flushPromises();
    expect(w.text()).toContain('All clients');
    expect(w.text()).toContain('No clients yet');
    expect(spy.mock.calls.map((c) => String(c[0])).sort()).toEqual(['/api/admin/clients', '/api/admin/crm/board']);
  });
});
