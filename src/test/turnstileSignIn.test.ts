import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SignInView from '../views/SignInView.vue';
import { router } from '../router';
import * as turnstile from '../lib/turnstile';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

/** Cloudflare's script, replaced: render() remembers the options so a test can "pass" the check. */
function fakeTurnstile() {
  const state = { options: null as Record<string, unknown> | null, el: null as HTMLElement | null };
  const api = {
    render: vi.fn((el: HTMLElement, options: Record<string, unknown>) => {
      state.options = options;
      state.el = el;
      return 'widget-1';
    }),
    reset: vi.fn(),
    remove: vi.fn(),
  };
  return { api, state, pass: (token = 'tok-1') => (state.options!.callback as (t: string) => void)(token) };
}

beforeEach(() => setActivePinia(createPinia()));
afterEach(() => vi.restoreAllMocks());

async function mountView(opts: { key: string | null; script?: 'ok' | 'blocked' }) {
  vi.spyOn(turnstile, 'signInSiteKey').mockResolvedValue(opts.key);
  const fake = fakeTurnstile();
  vi.spyOn(turnstile, 'loadTurnstile').mockImplementation(() =>
    opts.script === 'blocked' ? Promise.reject(new Error('blocked')) : Promise.resolve(fake.api),
  );
  const w = mount(SignInView, { global: { plugins: [router] } });
  await flushPromises();
  return { w, fake };
}

const requestCodeCalls = (fetchMock: { mock: { calls: unknown[][] } }) =>
  fetchMock.mock.calls.filter((c) => String(c[0]) === '/api/auth/request-code');

describe('sign-in bot check', () => {
  it('with a site key, the check box is drawn with that key', async () => {
    const { fake } = await mountView({ key: '0xSITE' });
    expect(fake.api.render).toHaveBeenCalledTimes(1);
    expect(fake.state.options).toMatchObject({ sitekey: '0xSITE' });
  });

  it('asks the person to wait for the check, and sends nothing, until it has passed', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(202, { message: 'ok' }));
    const { w } = await mountView({ key: '0xSITE' });
    await w.get('#email').setValue('someone@example.test');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(requestCodeCalls(fetchMock)).toHaveLength(0);
    expect(w.text()).toContain('wait for the security check');
  });

  it('sends the token with the code request, and the check box goes away with the email step', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(202, { message: 'ok' }));
    const { w, fake } = await mountView({ key: '0xSITE' });
    fake.pass('tok-9');
    await w.get('#email').setValue('someone@example.test');
    await w.get('form').trigger('submit');
    await flushPromises();
    const calls = requestCodeCalls(fetchMock);
    expect(calls).toHaveLength(1);
    expect(JSON.parse(String((calls[0]![1] as RequestInit).body))).toEqual({ email: 'someone@example.test', turnstileToken: 'tok-9' });
    expect(fake.api.remove).toHaveBeenCalled();
    expect(w.find('#code').exists()).toBe(true);
  });

  it('says so when the server refuses the check, keeps the email, and asks for a new check (a token works once)', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(403, { error: 'captcha_failed' }));
    const { w, fake } = await mountView({ key: '0xSITE' });
    fake.pass();
    await w.get('#email').setValue('someone@example.test');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(w.text()).toContain('security check did not pass');
    expect(fake.api.reset).toHaveBeenCalled();
    expect((w.get('#email').element as HTMLInputElement).value).toBe('someone@example.test');
  });

  it('without a site key there is no check box and no token (your own computer)', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(202, { message: 'ok' }));
    const { w, fake } = await mountView({ key: null });
    expect(fake.api.render).not.toHaveBeenCalled();
    await w.get('#email').setValue('someone@example.test');
    await w.get('form').trigger('submit');
    await flushPromises();
    const calls = requestCodeCalls(fetchMock);
    expect(JSON.parse(String((calls[0]![1] as RequestInit).body))).toEqual({ email: 'someone@example.test' });
  });

  it('when the script is blocked, the screen says what to do instead of waiting forever', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(202, { message: 'ok' }));
    const { w } = await mountView({ key: '0xSITE', script: 'blocked' });
    await w.get('#email').setValue('someone@example.test');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(requestCodeCalls(fetchMock)).toHaveLength(0);
    expect(w.text()).toContain('could not load');
  });

  it('the page security headers allow Cloudflare\'s check and nothing else new', async () => {
    const headers = (await import('../../public/_headers?raw')).default;
    expect(headers).toMatch(/script-src 'self' https:\/\/challenges\.cloudflare\.com;/);
    expect(headers).toMatch(/frame-src https:\/\/challenges\.cloudflare\.com;/);
    expect(headers).toMatch(/default-src 'self'/);
    expect(headers).not.toMatch(/'unsafe-eval'/);
  });
});
