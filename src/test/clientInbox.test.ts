import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import ClientInbox from '../components/ClientInbox.vue';
import { useSession } from '../stores/session';
import { useTeamUnread } from '../stores/teamUnread';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const ORG = '00000000-0000-4000-8000-000000000001';
const PROJECT = '00000000-0000-4000-8000-000000000002';
const inbox = (unread: number) => ({
  unreadTotal: unread,
  clients: [{ organizationId: ORG, name: 'Harbor Health', unread, lastAt: '2026-12-05T15:00:00Z', projectId: PROJECT,
    last: { area: 'step', context: 'Upload your documents', body: 'Is a scan of the agreement fine?', authorName: 'Dana Reyes' } }],
});
const thread = {
  organizationId: ORG, name: 'Harbor Health', projectId: PROJECT,
  comments: [
    { id: 'a', area: 'step', context: 'Upload your documents', body: 'Is a scan of the agreement fine?', createdAt: '2026-12-05T15:00:00Z', fromClient: true, authorName: 'Dana Reyes' },
    { id: 'b', area: 'message', context: null, body: 'Yes, a scan is fine.', createdAt: '2026-12-05T16:00:00Z', fromClient: false, authorName: null },
  ],
};
let unread = 1;
let calls: { method: string; path: string; body: any }[];
function mockApi() {
  calls = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const method = init?.method ?? 'GET';
    const path = String(url);
    calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (path === '/api/admin/team/summary') return json(200, { teamUnread: 2, mentionsUnread: 0, totalUnread: 2, channels: [], records: [], staff: [] });
    if (method === 'GET' && path === '/api/admin/client-inbox') return json(200, inbox(unread));
    if (method === 'GET' && path === `/api/admin/client-inbox/${ORG}`) return json(200, thread);
    if (method === 'POST' && path === `/api/admin/client-inbox/${ORG}/seen`) { unread = 0; return json(200, { ok: true }); }
    if (method === 'POST' && path === `/api/admin/projects/${PROJECT}/comments`) return json(201, { comments: [] });
    return json(404, { error: 'not_found' });
  });
}
async function mountIt() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/admin/records/:id/portal', name: 'admin-client', component: { template: '<div />' } }] });
  const w = mount(ClientInbox, { global: { plugins: [router] }, attachTo: document.body });
  await flushPromises();
  return w;
}
beforeEach(() => {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' };
  unread = 1;
  mockApi();
});
afterEach(() => { vi.restoreAllMocks(); document.body.innerHTML = ''; });

describe('client inbox', () => {
  it('lists the client with where they wrote and an unread count in words', async () => {
    const w = await mountIt();
    expect(w.text()).toContain('Harbor Health');
    expect(w.text()).toContain('Dana Reyes, Getting started: Upload your documents');
    expect(w.text()).toContain('Is a scan of the agreement fine?');
    expect(w.text()).toContain('1 unread');
  });

  it('opening a client shows the whole conversation, marks it read and the badge drops', async () => {
    const w = await mountIt();
    await w.get('button.inbox-open').trigger('click');
    await flushPromises();
    expect(w.text()).toContain('Yes, a scan is fine.');
    expect(w.text()).toContain('Getting started: Upload your documents');
    expect(calls.some((c) => c.method === 'POST' && c.path.endsWith('/seen'))).toBe(true);
    expect(useTeamUnread().clientTotal).toBe(0);
  });

  it('the assistant can reply, and an empty reply is refused in words', async () => {
    const w = await mountIt();
    await w.get('button.inbox-open').trigger('click');
    await flushPromises();
    await w.get('form.inbox-reply').trigger('submit');
    expect(w.text()).toContain('Write your reply first.');
    await w.get('#inbox-reply').setValue('Thank you, got it.');
    await w.get('form.inbox-reply').trigger('submit');
    await flushPromises();
    expect(calls.find((c) => c.method === 'POST' && c.path === `/api/admin/projects/${PROJECT}/comments`)!.body).toEqual({ body: 'Thank you, got it.' });
  });

  it('adds client messages to the menu count', async () => {
    const s = useTeamUnread();
    await s.load();
    expect(s.teamTotal).toBe(2);
    expect(s.clientTotal).toBe(1);
    expect(s.total).toBe(3);
    expect(s.notificationsTotal).toBe(1);
  });
});
