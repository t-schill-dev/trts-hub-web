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
  it('offers a Send report button only when asked, and sends the details with the note', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(200, { ok: true }));
    describe(new ApiError(500, 'unknown_error'), 'x');
    const on = mount(ProblemNote, { props: { text: 'Did not save.', help: true } });
    expect(on.text()).toContain('We noticed an error on our side and we’ll look into it!');
    await on.get('button').trigger('click');
    await on.get('textarea').setValue('I was uploading my logo.');
    await on.findAll('button').find((b) => b.text() === 'Send report')!.trigger('click');
    await flushPromises();
    const [path, init] = fetchMock.mock.calls[0]!;
    expect(String(path)).toBe('/api/me/problem-report');
    const sent = JSON.parse(String((init as RequestInit).body));
    expect(sent).toMatchObject({ message: 'Did not save.', code: 'unknown_error', status: 500, note: 'I was uploading my logo.' });
    expect(on.text()).toContain('Thank you');
    expect(mount(ProblemNote, { props: { text: 'Did not save.' } }).find('button').exists()).toBe(false);
    expect(mount(ProblemNote, { props: { text: '', help: true } }).html()).not.toContain('button');
  });
  it('falls back to the email app when the report cannot be sent', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(500, { error: 'boom' }));
    const w = mount(ProblemNote, { props: { text: 'Did not save.', help: true } });
    await w.get('button').trigger('click');
    await w.findAll('button').find((b) => b.text() === 'Send report')!.trigger('click');
    await flushPromises();
    const href = decodeURIComponent(w.get('a').attributes('href')!);
    expect(href).toContain(`mailto:${site.supportEmail}`);
    expect(href).toContain('Message shown: Did not save.');
    expect(href).toContain('What I was doing');
    expect(w.text()).toContain(site.supportEmail);
  });
});

suite('the prefilled email', () => {
  it('carries the error code and time from the last failure, and no sign-in details', () => {
    describe(new ApiError(502, 'books_unavailable'), 'x');
    const href = decodeURIComponent(supportMailto('Did not save.'));
    expect(href).toContain('Error: books_unavailable (502)');
    expect(href).toContain('Time: 20');
    expect(href).toContain('subject=Portal problem: Did not save. (books_unavailable)');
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
    expect(w.text()).toContain('Send report to support');
    vi.restoreAllMocks();
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('x'));
    const w2 = mount(ActionsView, { global: { stubs: { 'router-link': true } } });
    await flushPromises();
    expect(w2.text()).toContain('check your internet connection');
    expect(w2.text()).not.toContain('Send report to support');
  });
});
