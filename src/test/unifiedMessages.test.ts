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

beforeEach(() => {
  setActivePinia(createPinia());
  urls = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    const u = String(url);
    urls.push(u);
    if (u === '/api/admin/team/summary') return json(200, summary);
    if (u.startsWith('/api/admin/team/messages')) return json(200, { messages: [], previousReadAt: null });
    if (u.startsWith('/api/admin/projects/overview')) return json(200, { projects: [row({}), row({ projectId: 'p2', projectName: 'Pillar 3 proposal' }), row({ projectId: 'p3', organizationId: 'o2', clientName: 'Bay Food Bank', projectName: 'Audit' })] });
    if (u.startsWith('/api/admin/inbox?')) return json(200, { counts: { all: 1, unread: 1, waiting: 0 }, items: [{ projectId: 'p1', organizationId: 'o1', organizationName: 'Harbor Health', projectName: 'Summer staff course', snippet: 'Hi', lastFromClient: true, lastAuthorName: 'Dana', lastArea: 'message', lastAt: '2026-12-21T15:00:00Z', unread: 3 }] });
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
});
