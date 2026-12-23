import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe as suite, expect, it, vi } from 'vitest';
import { ApiError, api, onSessionExpired } from '../lib/api';
import { describe, needsSupport, OFFLINE_TEXT, supportMailto } from '../lib/problems';
import ProblemNote from '../components/ProblemNote.vue';
import ActionsView from '../views/client/ActionsView.vue';
import { site } from '../config/site';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

beforeEach(() => setActivePinia(createPinia()));
afterEach(() => vi.restoreAllMocks());

suite('which errors need support', () => {
  it('flags server failures and our own failures, not things the client can fix', () => {
    expect(needsSupport(new ApiError(500, 'unknown_error'))).toBe(true);
    expect(needsSupport(new ApiError(503, 'x'))).toBe(true);
    expect(needsSupport(new ApiError(200, 'unexpected_response'))).toBe(true);
    expect(needsSupport(new ApiError(400, 'upload_check_failed'))).toBe(true);
    expect(needsSupport(new ApiError(400, 'invalid_input', 'email'))).toBe(false);
    expect(needsSupport(new ApiError(401, 'unauthorized'))).toBe(false);
    expect(needsSupport(new ApiError(429, 'too_many_requests'))).toBe(false);
    expect(needsSupport(new ApiError(0, 'network_error'))).toBe(false);
    expect(needsSupport(new Error('boom'))).toBe(false);
  });
  it('a dropped connection says to check the connection, with no support line', () => {
    expect(describe(new ApiError(0, 'network_error'), 'fallback')).toEqual({ text: OFFLINE_TEXT, help: false });
  });
  it('own wording wins, and a server failure still adds the support line', () => {
    expect(describe(new ApiError(500, 'storage_unavailable'), 'f', { storage_unavailable: 'Storage is down.' })).toEqual({ text: 'Storage is down.', help: true });
    expect(describe(new ApiError(409, 'round_closed'), 'f', { round_closed: 'Closed.' })).toEqual({ text: 'Closed.', help: false });
  });
});

suite('the support note', () => {
  it('shows a mailto link and the plain address only when asked', () => {
    const on = mount(ProblemNote, { props: { text: 'Did not save.', help: true } });
    const href = decodeURIComponent(on.get('a').attributes('href')!);
    expect(href).toContain(`mailto:${site.supportEmail}`);
    expect(href).toContain('Message shown: Did not save.');
    expect(href).toContain('What I was doing');
    expect(on.text()).toContain(site.supportEmail);
    const off = mount(ProblemNote, { props: { text: 'Did not save.' } });
    expect(off.find('a').exists()).toBe(false);
    expect(mount(ProblemNote, { props: { text: '', help: true } }).html()).not.toContain(site.supportEmail);
  });
});

suite('the prefilled email', () => {
  it('carries the error code and time from the last failure, and no sign-in details', () => {
    describe(new ApiError(502, 'books_unavailable'), 'x');
    const href = decodeURIComponent(supportMailto('Did not save.'));
    expect(href).toContain('Error: books_unavailable (502)');
    expect(href).toContain('Time: 20');
    expect(href.toLowerCase()).not.toContain('cookie');
  });
});

suite('api failures', () => {
  it('a network failure becomes network_error', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(api('/me/actions')).rejects.toMatchObject({ code: 'network_error', status: 0 });
  });
  it('401 on a normal page means the session ended; on /me and /auth it does not', async () => {
    const seen = vi.fn();
    onSessionExpired(seen);
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(401, { error: 'unauthorized' }));
    await expect(api('/me/actions')).rejects.toBeInstanceOf(ApiError);
    expect(seen).toHaveBeenCalledTimes(1);
    await expect(api('/me')).rejects.toBeInstanceOf(ApiError);
    await expect(api('/auth/verify-code', { method: 'POST', body: {} })).rejects.toBeInstanceOf(ApiError);
    expect(seen).toHaveBeenCalledTimes(1);
  });
});

suite('a failed load on a client page', () => {
  it('server failure shows the support line; offline does not', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(500, { error: 'boom' }));
    const w = mount(ActionsView, { global: { stubs: { 'router-link': true } } });
    await flushPromises();
    expect(w.text()).toContain('We could not load your actions');
    expect(w.text()).toContain(site.supportEmail);
    vi.restoreAllMocks();
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('x'));
    const w2 = mount(ActionsView, { global: { stubs: { 'router-link': true } } });
    await flushPromises();
    expect(w2.text()).toContain('check your internet connection');
    expect(w2.text()).not.toContain(site.supportEmail);
  });
});
