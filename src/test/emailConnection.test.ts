import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routeLocationKey } from 'vue-router';
import EmailView from '../views/admin/EmailView.vue';
import { useSession } from '../stores/session';

// The Email page shows the real link to the mailbox, not a fixed line.
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const global = { stubs: { RouterLink: { template: '<a><slot /></a>' } }, provide: { [routeLocationKey as symbol]: { name: 'admin-email', query: {} } } };

function boot(answer: () => Promise<Response>) {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => (String(url) === '/api/admin/email/connection' ? answer() : json({ drafts: [] })));
}
beforeEach(() => undefined);
afterEach(() => vi.restoreAllMocks());

describe('email connection notice', () => {
  it('says Connected with the mailbox address', async () => {
    boot(() => json({ connected: true, mailbox: 'box@mail.example', messagesTotal: 3 }));
    const w = mount(EmailView, { global });
    await flushPromises();
    expect(w.get('.notice').text()).toContain('Connected to box@mail.example');
    expect(w.get('.notice').text()).not.toContain('Not connected');
  });
  it('says Not connected, with the reason, when the API refuses', async () => {
    boot(() => json({ connected: false, error: 'gmail_refused' }, 502));
    const w = mount(EmailView, { global });
    await flushPromises();
    expect(w.get('.notice').text()).toContain('Not connected');
    expect(w.get('.notice').text()).toContain('gmail_refused');
  });
});
