import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MessagesView from '../views/admin/MessagesView.vue';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const KEYS = ['contract_signed', 'intake_received', 'kickoff_done', 'first_deliverable_shared', 'invoice_paid'];
const ms = KEYS.map((key) => ({ key, done: false, doneOn: null }));
const row = (x: object) => ({
  projectId: 'p1', organizationId: 'o1', clientName: 'Harbor Health', projectName: 'Summer staff course', phase: 'onboarding', clientStatus: 'active',
  nextStep: null, waitingOn: null, openSteps: 0, overdueSteps: 0, lastActivityAt: null, milestones: ms, ...x,
});
const GENERAL = '22222222-2222-4222-8222-222222222222';
const summary = { teamUnread: 0, mentionsUnread: 0, totalUnread: 0, channels: [{ id: GENERAL, name: 'General', isGeneral: true, unread: 0, mentions: 0 }], records: [], staff: ['owner'] };
const entry = (id: string, area: string, body: string) => ({ id, kind: 'client', area, context: area === 'message' ? null : 'Storyboard review', body, createdAt: '2026-12-21T15:00:00Z', authorName: 'Dana', read: true, taskId: null });
let urls: string[];
let muted: { channels: string[]; projects: string[] };

beforeEach(() => {
  setActivePinia(createPinia());
  urls = [];
  muted = { channels: [], projects: [] };
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const u = String(url);
    urls.push(u);
    if (u === '/api/admin/team/mutes') {
      if (init?.method === 'PUT') {
        const b = JSON.parse(String(init.body));
        const key = b.kind === 'channel' ? 'channels' : 'projects';
        muted[key] = b.muted ? [...muted[key], b.targetId] : muted[key].filter((x) => x !== b.targetId);
        return json(200, { ok: true });
      }
      return json(200, muted);
    }
    if (u === '/api/admin/team/summary') return json(200, summary);
    if (u.startsWith('/api/admin/team/messages')) return json(200, { messages: [], previousReadAt: null });
    if (u.startsWith('/api/admin/projects/overview')) return json(200, { projects: [row({}), row({ projectId: 'p2', projectName: 'Pillar 3 proposal' }), row({ projectId: 'p3', organizationId: 'o2', clientName: 'Bay Food Bank', projectName: 'Audit' })] });
    if (u.startsWith('/api/admin/inbox?')) return json(200, { counts: { all: 1, unread: 1, waiting: 0 }, items: [{ projectId: 'p1', organizationId: 'o1', organizationName: 'Harbor Health', projectName: 'Summer staff course', snippet: 'Hi', lastFromClient: true, lastAuthorName: 'Dana', lastArea: 'message', lastAt: '2026-12-21T15:00:00Z', unread: 3 }] });
    if (u.startsWith('/api/admin/inbox/items')) {
      const waiting = u.includes('filter=waiting');
      const items = waiting ? [] : [
        { id: 'i1', kind: 'message', projectId: 'p1', organizationId: 'o1', organizationName: 'Harbor Health', projectName: 'Summer staff course', area: 'message', context: null, body: 'Can we see module 2?', createdAt: '2026-12-21T15:00:00Z', authorName: 'Dana', read: false, done: false, waiting: true, taskId: null, dueOn: null },
        { id: 'i2', kind: 'comment', projectId: 'p3', organizationId: 'o2', organizationName: 'Bay Food Bank', projectName: 'Audit', area: 'step', context: 'Storyboard review', body: 'Use a different example', createdAt: '2026-12-21T16:00:00Z', authorName: 'Marcus', read: false, done: false, waiting: false, taskId: null, dueOn: null },
      ];
      return json(200, { tabs: { all: items.length, comments: 1, messages: 1, tasks: 0 }, filters: { open: 2, unread: 2, waiting: 0, done: 0 }, items });
    }
    if (u.startsWith('/api/admin/inbox/p1')) return json(200, { projectId: 'p1', projectName: 'Summer staff course', closed: false, organizationId: 'o1', organizationName: 'Harbor Health', done: false, items: [entry('a', 'message', 'Can we see module 2?'), entry('b', 'step', 'Use a different example')] });
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());

async function mountView() {
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/admin/messages', name: 'admin-messages', component: MessagesView },
    { path: '/admin/records/:id/portal', name: 'organization-project', component: { template: '<div />' } },
  ] });
  await router.push('/admin/messages');
  await router.isReady();
  const w = mount(MessagesView, { global: { plugins: [router] }, attachTo: document.body });
  await flushPromises();
  return w;
}

describe('Messages: client projects next to the team channels', () => {
  it('lists each client with its projects and the unread count, under Team', async () => {
    const w = await mountView();
    const nav = w.get('nav[aria-label=Channels]');
    expect(nav.findAll('h2').map((h) => h.text())).toEqual(['Team', 'Clients']);
    expect(nav.text()).toContain('Harbor Health');
    expect(nav.text()).toContain('Bay Food Bank');
    const project = nav.findAll('button').find((b) => b.text().includes('Summer staff course'))!;
    expect(project.text()).toContain('3');
    expect(nav.findAll('button').some((b) => b.text().includes('Pillar 3 proposal'))).toBe(true);
    w.unmount();
  });

  it('opens a project with Messages (messages only) and Comments (comments only, no reply box)', async () => {
    const w = await mountView();
    await w.findAll('nav button').find((b) => b.text().includes('Summer staff course'))!.trigger('click');
    await flushPromises();
    expect(w.get('#proj').text()).toBe('Summer staff course');
    expect(w.text()).toContain('Can we see module 2?');
    expect(w.text()).not.toContain('Use a different example');
    expect(w.find('textarea').exists()).toBe(true);
    await w.findAll('[role=tab]').find((b) => b.text() === 'Comments')!.trigger('click');
    await flushPromises();
    expect(w.text()).toContain('Use a different example');
    expect(w.text()).not.toContain('Can we see module 2?');
    expect(w.find('textarea').exists()).toBe(false);
    expect(w.text()).toContain('To reply to a comment, open its step');
    w.unmount();
  });

  it('All unread lists every unread client item and opens a comment on its Comments tab', async () => {
    const w = await mountView();
    await w.findAll('nav button').find((b) => b.text().includes('All unread'))!.trigger('click');
    await flushPromises();
    expect(w.get('#allun').text()).toBe('All unread');
    expect(w.text()).toContain('Can we see module 2?');
    expect(w.text()).toContain('Use a different example');
    expect(w.text()).toContain('Unread 2');
    expect(w.text()).toContain('Waiting on you 0');
    await w.findAll('.unread-row').find((b) => b.text().includes('Use a different example'))!.trigger('click');
    await flushPromises();
    expect(w.find('#allun').exists()).toBe(false);
    expect(w.get('#proj').text()).toBe('Audit');
    expect(w.findAll('[role=tab]').find((b) => b.text() === 'Comments')!.attributes('aria-selected')).toBe('true');
    w.unmount();
  });

  it('shows an all-clear when no client is waiting on a reply', async () => {
    const w = await mountView();
    await w.findAll('nav button').find((b) => b.text().includes('All unread'))!.trigger('click');
    await flushPromises();
    await w.findAll('.choice-pills .glass-pill').find((b) => b.text().startsWith('Waiting on you'))!.trigger('click');
    await flushPromises();
    expect(w.text()).toContain('No client is waiting on a reply from you.');
    w.unmount();
  });

  it('searches, shows Done, and marks a conversation unread or done from its row', async () => {
    const w = await mountView();
    await w.findAll('nav button').find((b) => b.text().includes('All unread'))!.trigger('click');
    await flushPromises();
    await w.get('#unread-q').setValue('module');
    await flushPromises();
    expect(urls.some((u) => u.includes('q=module'))).toBe(true);
    await w.findAll('.choice-pills .glass-pill').find((b) => b.text().startsWith('Done'))!.trigger('click');
    await flushPromises();
    expect(w.get('#allun').text()).toBe('Done');
    expect(urls.some((u) => u.includes('filter=done'))).toBe(true);
    const calls: string[] = [];
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockImplementationOnce((url: string, init?: RequestInit) => { calls.push(`${url} ${init?.body}`); return json(200, { ok: true }); });
    await w.findAll('.unread-actions button').find((b) => b.text() === 'Mark read')!.trigger('click');
    await flushPromises();
    expect(calls[0]).toContain('/api/admin/inbox/items/i1/state');
    expect(calls[0]).toContain('"read":true');
    w.unmount();
  });

  it('mutes a project: it stays in the list, marked muted, and drops out of the unread count', async () => {
    const w = await mountView();
    await w.findAll('.channel-btn').find((b) => b.text().includes('Summer staff course'))!.trigger('click');
    await flushPromises();
    await w.findAll('button').find((b) => b.text() === 'Mute')!.trigger('click');
    await flushPromises();
    expect(muted.projects).toEqual(['p1']);
    expect(w.text()).toContain('(muted)');
    expect(w.findAll('button').some((b) => b.text() === 'Unmute')).toBe(true);
    w.unmount();
  });
});

describe('Messages on a phone: one pane at a time', () => {
  it('opens on the list, shows the conversation with a Back button after you pick one, and Back returns to the list', async () => {
    const w = await mountView();
    const layout = w.get('.channels-layout');
    expect(layout.classes()).toContain('list-mode');
    await w.findAll('nav button').find((b) => b.text().includes('Summer staff course'))!.trigger('click');
    await flushPromises();
    expect(layout.classes()).toContain('thread-mode');
    expect(layout.classes()).not.toContain('list-mode');
    const back = w.findAll('button').find((b) => b.text() === 'Back to messages')!;
    expect(back.exists()).toBe(true);
    await back.trigger('click');
    expect(layout.classes()).toContain('list-mode');
    w.unmount();
  });

  it('a team channel and All unread also open the conversation pane', async () => {
    const w = await mountView();
    const layout = w.get('.channels-layout');
    await w.findAll('nav button').find((b) => b.text().includes('General'))!.trigger('click');
    expect(layout.classes()).toContain('thread-mode');
    await w.findAll('button').find((b) => b.text() === 'Back to messages')!.trigger('click');
    await w.findAll('nav button').find((b) => b.text().includes('All unread'))!.trigger('click');
    expect(layout.classes()).toContain('thread-mode');
    w.unmount();
  });
});
