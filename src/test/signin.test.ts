import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SignInView from '../views/SignInView.vue';
import { useSession } from '../stores/session';
import { router } from '../router';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

beforeEach(() => setActivePinia(createPinia()));
afterEach(() => vi.restoreAllMocks());

function mountView() {
  return mount(SignInView, { global: { plugins: [router] } });
}

describe('sign-in screen', () => {
  it('asks for an email, then a 6-digit code, with the same calm message for everyone', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      json(202, { message: 'If this email has access, a code is on its way.' }),
    );
    const w = mountView();
    await w.get('#email').setValue('someone@example.test');
    await w.get('form').trigger('submit');
    await flushPromises();

    expect(fetchMock.mock.calls.map((c) => String(c[0]))).toContain('/api/auth/request-code');
    expect(w.text()).toContain('If this email has access, a code is on its way.');
    expect(w.find('#code').exists()).toBe(true);
  });

  it('keeps what you typed and explains what to do when the code is wrong', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
      String(url).endsWith('request-code') ? json(202, {}) : json(401, { error: 'invalid_code' }),
    );
    const w = mountView();
    await w.get('#email').setValue('someone@example.test');
    await w.get('form').trigger('submit');
    await flushPromises();
    await w.get('#code').setValue('123456');
    await w.get('form').trigger('submit');
    await flushPromises();

    expect(w.get('[role="alert"]').text()).toContain('That code did not work');
    expect((w.get('#code').element as HTMLInputElement).value).toBe('123456');
  });

  it('does not let you submit an incomplete code', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(202, {}));
    const w = mountView();
    await w.get('#email').setValue('someone@example.test');
    await w.get('form').trigger('submit');
    await flushPromises();
    await w.get('#code').setValue('123');
    expect(w.get('button[type="submit"]').attributes('disabled')).toBeDefined();
  });
});

describe('session store', () => {
  it('treats 401 and 403 as signed out', async () => {
    const session = useSession();
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(401, { error: 'not_signed_in' }));
    await session.load();
    expect(session.signedIn).toBe(false);
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(403, { error: 'access_removed' }));
    await session.load();
    expect(session.signedIn).toBe(false);
  });
  it('asks you to wait when there have been too many tries', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(429, { error: 'too_many_requests' }));
    const w = mountView();
    await w.get('#email').setValue('someone@example.test');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(w.text()).toContain('Please wait a minute, then try again.');
  });
});
