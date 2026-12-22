import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import AdminView from '../views/AdminView.vue';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

beforeEach(() => setActivePinia(createPinia()));
afterEach(() => vi.restoreAllMocks());

function adminRouter() {
  const Empty = { template: '<div />' };
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin', name: 'admin', component: Empty },
      { path: '/admin/contacts', name: 'admin-contacts', component: Empty },
    ],
  });
}
function mountAdmin(needsSecondStep: boolean, router = adminRouter()) {
  const session = useSession();
  session.me = { role: 'admin', email: 'owner@trts.example', needsSecondStep };
  return mount(AdminView, { global: { plugins: [router], stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
}

describe('admin second step', () => {
  it('offers first-time setup, shows the QR code, then confirms the code', async () => {
    const calls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
      const path = String(url);
      calls.push(`${init?.method ?? 'GET'} ${path}`);
      if (path === '/api/admin/mfa') return json(200, { enrolled: false, secondStepDone: false, fresh: false });
      if (path === '/api/admin/mfa/enroll') return json(200, { factorId: 'f1', qrCode: 'data:image/svg+xml;utf8,qr', secret: 'KEY123' });
      if (path === '/api/admin/mfa/verify') return json(200, { ok: true });
      if (path === '/api/admin/clients') return json(200, { clients: [] });
      return json(200, { role: 'admin', email: 'owner@trts.example', needsSecondStep: false, staffRole: 'owner' });
    });
    const w = mountAdmin(true);
    await flushPromises();
    expect(w.text()).toContain('Set up authenticator');

    await w.get('button').trigger('click');
    await flushPromises();
    expect(w.get('img').attributes('alt')).toBe('Authenticator setup QR code');
    expect(w.text()).toContain('KEY123');

    await w.get('#mfa-code').setValue('123456');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(calls).toContain('POST /api/admin/mfa/verify');
    expect(w.text()).toContain('Opening Organizations');
  });

  it('only asks for the code when an authenticator is already set up', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(200, { enrolled: true, secondStepDone: false, fresh: false }));
    const w = mountAdmin(true);
    await flushPromises();
    expect(w.find('img').exists()).toBe(false);
    expect(w.text()).toContain('Enter the 6-digit code from your authenticator app.');
  });

  it('keeps the code in the box and explains a wrong one', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
      String(url).endsWith('/verify') ? json(401, { error: 'invalid_code' }) : json(200, { enrolled: true, secondStepDone: false, fresh: false }),
    );
    const w = mountAdmin(true);
    await flushPromises();
    await w.get('#mfa-code').setValue('000000');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(w.get('[role="alert"]').text()).toContain('That code did not work');
    expect((w.get('#mfa-code').element as HTMLInputElement).value).toBe('000000');
  });

  it('goes straight to the one Organizations list at aal2, with no second list on the home page', async () => {
    const router = adminRouter();
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(200, { clients: [] }));
    mountAdmin(false, router);
    await flushPromises();
    expect(router.currentRoute.value.name).toBe('admin-contacts');
  });
});

describe('admin recovery code', () => {
  it('lets an admin with a lost authenticator use a recovery code', async () => {
    const calls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
      const path = String(url);
      calls.push(`${init?.method ?? 'GET'} ${path}`);
      if (path === '/api/admin/mfa') return json(200, { enrolled: true, secondStepDone: false, fresh: false });
      if (path === '/api/admin/recovery/use') return json(200, { ok: true });
      return json(401, { error: 'unauthenticated' });
    });
    const w = mountAdmin(true);
    await flushPromises();
    await w.findAll('button').find((b) => b.text().includes("can't use my authenticator"))!.trigger('click');
    await w.get('#recovery-code').setValue('ABCDE-FGHJK');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(calls).toContain('POST /api/admin/recovery/use');
    expect(w.text()).toContain('signed out everywhere');
  });

  it('says so when recovery is locked', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      if (String(url) === '/api/admin/mfa') return json(200, { enrolled: true, secondStepDone: false, fresh: false });
      return json(429, { error: 'locked' });
    });
    const w = mountAdmin(true);
    await flushPromises();
    await w.findAll('button').find((b) => b.text().includes("can't use my authenticator"))!.trigger('click');
    await w.get('#recovery-code').setValue('ABCDE-FGHJK');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(w.text()).toContain('locked for 15 minutes');
  });
});
