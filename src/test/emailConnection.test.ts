import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routeLocationKey } from 'vue-router';
import EmailView from '../views/admin/EmailView.vue';
import { useSession } from '../stores/session';

// The Email page shows the real link to the mailbox, not a fixed line.
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const global = { stubs: { RouterLink: { template: '<a><slot /></a>' } }, provide: { [routeLocationKey as symbol]: { name: 'admin-email', query: {} } } };

const threads = {
  mailbox: 'box@mail.example', lastSyncedAt: '2026-12-19T01:00:00Z', lastError: null, backfillDone: true,
  items: [{ id: 't1', subject: 'Camp course', snippet: 'Can we talk', lastAt: '2026-12-18T12:00:00Z', messageCount: 2, unread: true, lastDirection: 'in', lastFromName: 'Jordan P', lastFromEmail: 'jordan@camp.example' }],
};
const thread = {
  id: 't1', subject: 'Camp course', unread: true,
  messages: [{ id: 'm1', direction: 'in', fromName: 'Jordan P', fromEmail: 'jordan@camp.example', to: ['box@mail.example'], cc: [], subject: 'Camp course', body: 'Hello <b>there</b>\nSecond line', sentAt: '2026-12-18T12:00:00Z', attachments: 1 }],
};

function boot(answer: () => Promise<Response>) {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    const u = String(url);
    if (u === '/api/admin/email/connection') return answer();
    if (u.startsWith('/api/admin/email/threads?')) return json(threads);
    if (u === '/api/admin/email/threads/t1') return json(thread);
    return json({ drafts: [] });
  });
}
beforeEach(() => undefined);
afterEach(() => vi.restoreAllMocks());

describe('email connection notice', () => {
  it('says Connected with the mailbox address', async () => {
    boot(() => json({ connected: true, mailbox: 'box@mail.example', messagesTotal: 3 }));
    const w = mount(EmailView, { global });
    await flushPromises();
    expect(w.get('.notice').text()).toContain('Connected to box@mail.example');
    expect(w.get('.notice').text()).toContain('nothing is sent, deleted or changed in Gmail');
    expect(w.get('.notice').text()).not.toContain('Not connected');
    expect(w.text()).not.toContain('Not connected');
  });
  it('says Not connected, with the reason, when the API refuses', async () => {
    boot(() => json({ connected: false, error: 'gmail_refused' }, 502));
    const w = mount(EmailView, { global });
    await flushPromises();
    expect(w.get('.notice').text()).toContain('Not connected');
    expect(w.get('.notice').text()).toContain('gmail_refused');
  });
  it('lists the conversations and shows one as plain text (no markup is run)', async () => {
    boot(() => json({ connected: true, mailbox: 'box@mail.example', messagesTotal: 3 }));
    const w = mount(EmailView, { global });
    await flushPromises();
    expect(w.get('.thread').text()).toContain('Jordan P');
    expect(w.get('.thread').text()).toContain('Camp course');
    await w.get('.thread').trigger('click');
    await flushPromises();
    expect(w.get('.body').text()).toContain('Hello <b>there</b>');
    expect(w.find('.body b').exists()).toBe(false);
    expect(w.text()).toContain('1 attachment. Open them in Gmail.');
  });
});
