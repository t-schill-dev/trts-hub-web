import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SignInView from '../views/SignInView.vue';
import { useSession } from '../stores/session';
import { router } from '../router';
import { forgetTurnstile } from '../lib/turnstile';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

beforeEach(() => setActivePinia(createPinia()));
afterEach(() => {
  vi.restoreAllMocks();
  forgetTurnstile();
  delete (window as any).turnstile;
});

function mountView() {
  return mount(SignInView, { global: { plugins: [router] } });
}

describe('sign-in screen', () => {
  it('asks for an email, then the emailed code, with the same calm message for everyone', async () => {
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

  it('sends the emailed code when you press Enter in the code field', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
      String(url).endsWith('request-code') ? json(202, {}) : json(401, { error: 'invalid_code' }),
    );
    const w = mountView();
    await w.get('#email').setValue('someone@example.test');
    await w.get('form').trigger('submit');
    await flushPromises();
    await w.get('#code').setValue('123456');
    await w.get('#code').trigger('keydown', { key: 'Enter' });
    await flushPromises();
    expect(fetchMock.mock.calls.map((c) => String(c[0]))).toContain('/api/auth/verify-code');
  });

  it('does not send an incomplete code, and says what to type', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(202, {}));
    const w = mountView();
    await w.get('#email').setValue('someone@example.test');
    await w.get('form').trigger('submit');
    await flushPromises();
    const calls = fetch.mock.calls.length;
    await w.get('#code').setValue('123');
    // The button stays enabled (validate on submit); pressing it explains instead of sending.
    expect(w.get('button[type="submit"]').attributes('disabled')).toBeUndefined();
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(fetch.mock.calls.length).toBe(calls);
    expect(w.get('.problem').text()).toContain('code from the email');
  });

  it('asks for an email address before sending a code', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(202, {}));
    const w = mountView();
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(fetch).not.toHaveBeenCalledWith(expect.stringContaining('code'), expect.anything());
    expect(w.get('.problem').text()).toContain('email address');
    expect((w.get('#email').element as HTMLInputElement).value).toBe('');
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

describe('emailed code length', () => {
  it('lets the code field take 8 digits (production), and sends them', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(202, {}));
    const w = mountView();
    await w.get('#email').setValue('someone@example.test');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(w.get('#code').attributes('maxlength')).toBe('8');

    await w.get('#code').setValue('12345678');
    await w.get('form').trigger('submit');
    await flushPromises();
    const verify = fetchMock.mock.calls.find((c) => String(c[0]).endsWith('verify-code'))!;
    expect(JSON.parse(String((verify[1] as RequestInit).body)).code).toBe('12345678');
  });
});

describe('sign-in security check (Turnstile)', () => {
  const health = { ok: true, environment: 'prod', turnstileSiteKey: 'site-key' };

  function widget() {
    let callback: (t: string) => void = () => {};
    const api = {
      render: vi.fn((_el: unknown, o: { callback: (t: string) => void }) => {
        callback = o.callback;
        return 'w1';
      }),
      reset: vi.fn(),
      remove: vi.fn(),
    };
    (window as any).turnstile = api;
    return { api, pass: (t: string) => callback(t) };
  }

  it('shows the check when the API gives a site key, and sends the token with the email', async () => {
    const t = widget();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
      String(url).endsWith('/health') ? json(200, health) : json(202, {}),
    );
    const w = mountView();
    await flushPromises();
    expect(t.api.render).toHaveBeenCalledOnce();
    expect(t.api.render.mock.calls[0]![1]).toMatchObject({ sitekey: 'site-key' });

    t.pass('tok-123');
    await w.get('#email').setValue('someone@example.test');
    await w.get('form').trigger('submit');
    await flushPromises();

    const call = fetchMock.mock.calls.find((c) => String(c[0]).endsWith('request-code'))!;
    expect(JSON.parse(String((call[1] as RequestInit).body))).toEqual({ email: 'someone@example.test', turnstileToken: 'tok-123' });
    expect(t.api.remove).toHaveBeenCalled(); // a token works once; the code form replaces the check
  });

  it('does not ask the API for a code until the check has passed', async () => {
    widget();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
      String(url).endsWith('/health') ? json(200, health) : json(202, {}),
    );
    const w = mountView();
    await flushPromises();
    await w.get('#email').setValue('someone@example.test');
    await w.get('form').trigger('submit');
    await flushPromises();

    expect(fetchMock.mock.calls.some((c) => String(c[0]).endsWith('request-code'))).toBe(false);
    expect(w.get('[role="alert"]').text()).toContain('security check');
  });

  it('shows a fresh check when you go back to try another email', async () => {
    const t = widget();
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
      String(url).endsWith('/health') ? json(200, health) : json(202, {}),
    );
    const w = mountView();
    await flushPromises();
    t.pass('tok-1');
    await w.get('#email').setValue('first@example.test');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(w.find('#code').exists()).toBe(true);
    expect(t.api.remove).toHaveBeenCalledTimes(1); // the old check went with the email form

    await w.get('button.small-link').trigger('click');
    await flushPromises();
    expect(t.api.render).toHaveBeenCalledTimes(2);
    t.pass('tok-2');
    await w.get('#email').setValue('second@example.test');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(w.find('#code').exists()).toBe(true); // not stuck on "wait for the security check"
  });
});
