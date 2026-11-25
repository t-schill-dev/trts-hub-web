import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SignInView from '../views/SignInView.vue';
import { router } from '../router';
import { forgetTestMode } from '../lib/testMode';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

beforeEach(() => {
  setActivePinia(createPinia());
  forgetTestMode();
});
afterEach(() => vi.restoreAllMocks());

describe('test mode on the sign-in screen', () => {
  it('is hidden unless the API says test mode is on here', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(200, { ok: true, environment: 'uat', testMode: false }));
    const w = mount(SignInView, { global: { plugins: [router] } });
    await flushPromises();
    expect(w.find('#test-key').exists()).toBe(false);
  });

  it('signs in with email and test key when it is on', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      const u = String(url);
      if (u.endsWith('/health')) return json(200, { ok: true, environment: 'uat', testMode: true });
      if (u.endsWith('/auth/test-sign-in')) return json(200, { role: 'admin' });
      return json(200, { role: 'admin', email: 'owner@x.example', needsSecondStep: false, testMode: true });
    });
    const w = mount(SignInView, { global: { plugins: [router] } });
    await flushPromises();
    expect(w.text()).toContain('Test mode');
    await w.get('#test-email').setValue('owner@x.example');
    await w.get('#test-key').setValue('the-key');
    await w.get('.test-mode-card form').trigger('submit');
    await flushPromises();
    const call = fetchMock.mock.calls.find((c) => String(c[0]) === '/api/auth/test-sign-in');
    expect(JSON.parse(String(call![1]!.body))).toEqual({ email: 'owner@x.example', key: 'the-key' });
  });

  it('explains a refused test sign-in', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
      String(url).endsWith('/health')
        ? json(200, { ok: true, environment: 'uat', testMode: true })
        : json(401, { error: 'invalid_code' }),
    );
    const w = mount(SignInView, { global: { plugins: [router] } });
    await flushPromises();
    await w.get('#test-email').setValue('owner@x.example');
    await w.get('#test-key').setValue('wrong');
    await w.get('.test-mode-card form').trigger('submit');
    await flushPromises();
    expect(w.text()).toContain('Test sign-in did not work');
  });
});

describe('session in test mode', () => {
  it('keeps the testMode flag from /me so the banner shows', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      json(200, { role: 'client', email: 'a@x.example', displayName: 'A', isApprover: false, testMode: true }),
    );
    const s = useSession();
    await s.load();
    expect(s.me?.testMode).toBe(true);
    expect(s.me?.role).toBe('client');
  });
  it('has no flag on a normal sign-in', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      json(200, { role: 'admin', email: 'o@x.example', needsSecondStep: false }),
    );
    const s = useSession();
    await s.load();
    expect(s.me?.testMode).toBeUndefined();
  });
});
