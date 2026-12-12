import axe from 'axe-core';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import InboxThread from '../components/InboxThread.vue';
import InboxView from '../views/admin/InboxView.vue';
import TodayView from '../views/admin/TodayView.vue';
import { router as appRouter } from '../router';
import { STAFF_MAIN } from '../components/staffMenu';
import { useSession } from '../stores/session';

// The staff Inbox: tabs, search in the address, one row per conversation, reading and replying on the same page,
// private notes, message to task, and the old Notifications address.
const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const P1 = '11111111-1111-4111-8111-111111111111';
const P2 = '22222222-2222-4222-8222-222222222222';
const M1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const M2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const O1 = '33333333-3333-4333-8333-333333333333';
const row = (o: Record<string, unknown> = {}) => ({
  projectId: P1, organizationId: O1, organizationName: 'Harbor Health', projectName: 'Harbor course', snippet: 'Can we move the call?',
  lastFromClient: true, lastAuthorName: 'Dana Reyes', lastArea: 'message', lastAt: '2026-12-08T15:00:00Z', unread: 2, ...o,
});
const it1 = (o: Record<string, unknown> = {}) => ({ id: M1, kind: 'client', area: 'message', context: null, body: 'Old question', createdAt: '2026-12-07T15:00:00Z', authorName: 'Dana Reyes', read: true, taskId: null, ...o });
const thread = (items: unknown[], o: Record<string, unknown> = {}) => ({
  projectId: P1, projectName: 'Harbor course', closed: false, organizationId: O1, organizationName: 'Harbor Health', done: false, items, ...o,
});
let calls: { method: string; path: string; body: any }[];
let listItems: any[];
let threadItems: any[];
const handlers: Record<string, (body: any) => Promise<Response>> = {};

function mockApi() {
  calls = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const method = init?.method ?? 'GET';
    const path = String(url);
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body });
    const key = `${method} ${path.split('?')[0]}`;
    if (handlers[key]) return handlers[key]!(body);
    if (key === 'GET /api/admin/inbox') return json(200, { counts: { all: listItems.length, unread: 1, waiting: 1 }, items: listItems });
    if (key === `GET /api/admin/inbox/${P1}`) return json(200, thread(threadItems));
    if (key === 'GET /api/admin/inbox/task-links') return json(200, { links: [] });
    if (key.startsWith('POST /api/admin/inbox/') && key.endsWith('/read')) return json(200, { ok: true });
    if (key === 'GET /api/admin/team/summary') return json(200, { teamUnread: 0, mentionsUnread: 0, totalUnread: 0, channels: [], records: [], staff: [] });
    if (key === 'GET /api/admin/client-notifications') return json(200, { unread: 0, items: [] });
    return json(404, { error: 'not_found' });
  });
}
function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/inbox', name: 'admin-inbox', component: InboxView },
      { path: '/admin/projects', name: 'admin-projects', component: { template: '<p>p</p>' } },
      { path: '/admin/clients', name: 'admin', component: { template: '<p>c</p>' } },
      { path: '/admin/today', name: 'admin-today', component: { template: '<p>today</p>' } },
    ],
  });
}
const as = (role: 'owner' | 'assistant') => {
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: role };
};
async function open(query = '') {
  const router = makeRouter();
  await router.push(`/admin/inbox${query}`);
  await router.isReady();
  const w = mount(InboxView, { global: { plugins: [router] }, attachTo: document.body });
  await flushPromises();
  return { w, router };
}
async function noAxeViolations(el: Element) {
  const r = await axe.run(el, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
}
beforeEach(() => {
  setActivePinia(createPinia());
  for (const k of Object.keys(handlers)) delete handlers[k];
  listItems = [row(), row({ projectId: P2, organizationName: 'Pine Dental', projectName: 'Pine course', snippet: 'You are welcome', lastFromClient: false, unread: 0 })];
  threadItems = [it1(), it1({ id: M2, body: 'Can we move the call?', read: false, createdAt: '2026-12-08T15:00:00Z' })];
  mockApi();
  as('owner');
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('Inbox list', () => {
  it('shows one row per conversation with client, project, newest line, time, and the three tabs', async () => {
    const { w } = await open();
    expect(w.get('h1').text()).toBe('Inbox');
    expect(w.findAll('.filter-tab').map((t) => t.text().replace(/\s+/g, ' '))).toEqual(['All 2', 'Unread 1', 'Waiting on you 1']);
    const rows = w.findAll('.rows .row');
    expect(rows).toHaveLength(2);
    expect(rows[0]!.text()).toContain('Harbor Health');
    expect(rows[0]!.text()).toContain('Harbor course');
    expect(rows[0]!.text()).toContain('Can we move the call?');
    expect(rows[0]!.text()).toContain('2 unread');
    expect(rows[1]!.text()).toContain('You: You are welcome');
    await noAxeViolations(w.element);
  });

  it('keeps the tab and the search in the address, with the names q and status', async () => {
    const { w, router } = await open();
    await w.findAll('.filter-tab')[2]!.trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ status: 'waiting' });
    expect(calls.at(-1)!.path).toBe('/api/admin/inbox?status=waiting');
    await w.get('#inbox-search').setValue('pine');
    await w.get('form[role="search"]').trigger('submit');
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ status: 'waiting', q: 'pine' });
    expect(calls.at(-1)!.path).toBe('/api/admin/inbox?status=waiting&q=pine');
    await w.findAll('.filter-tab')[0]!.trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ q: 'pine' });
  });

  it('starts from the address and says so when nothing matches', async () => {
    listItems = [];
    const { w } = await open('?status=unread&q=zzz');
    expect(w.get('#inbox-search').element).toHaveProperty('value', 'zzz');
    expect(w.findAll('.filter-tab')[1]!.attributes('aria-pressed')).toBe('true');
    expect(w.text()).toContain('Nothing matches that search.');
  });

  it('polls every 45 seconds while the page is visible', async () => {
    vi.useFakeTimers();
    try {
      await open();
      const before = calls.filter((c) => c.path.startsWith('/api/admin/inbox?')).length;
      await vi.advanceTimersByTimeAsync(45_000);
      expect(calls.filter((c) => c.path.startsWith('/api/admin/inbox?')).length).toBe(before + 1);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('reading and replying on the same page', () => {
  it('opens a row, shows the unread divider before the first unread message, marks it read and replies', async () => {
    const { w, router } = await open();
    await w.findAll('.rows .row')[0]!.trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.query.thread).toBe(P1);
    const entries = w.findAll('.inbox-thread .entries > li');
    expect(entries.map((e) => (e.classes().includes('unread-divider') ? 'DIVIDER' : e.find('.text').text()))).toEqual(['Old question', 'DIVIDER', 'Can we move the call?']);
    expect(calls.some((c) => c.method === 'POST' && c.path === `/api/admin/inbox/${P1}/read` && c.body.read === true)).toBe(true);
    handlers[`POST /api/admin/projects/${P1}/comments`] = (b) => {
      threadItems = [...threadItems, it1({ id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', kind: 'staff', body: b.body, read: true, authorName: null })];
      return json(201, { comments: [] });
    };
    await w.get('textarea').setValue('Yes, Tuesday works.');
    await w.get('.composer').trigger('submit');
    await flushPromises();
    expect(w.findAll('.inbox-thread .text').map((t) => t.text()).at(-1)).toBe('Yes, Tuesday works.');
    await noAxeViolations(w.element);
  });

  it('says what is missing instead of sending an empty reply, and keeps the text when sending fails', async () => {
    const { w } = await open(`?thread=${P1}`);
    await w.get('.composer').trigger('submit');
    expect(w.text()).toContain('Write your reply first.');
    handlers[`POST /api/admin/projects/${P1}/comments`] = () => json(500, { error: 'server_error' });
    await w.get('textarea').setValue('Hello');
    await w.get('.composer').trigger('submit');
    await flushPromises();
    expect(w.text()).toContain('That reply did not send');
    expect((w.get('textarea').element as HTMLTextAreaElement).value).toBe('Hello');
  });

  it('marks a conversation done and puts it back; marks it unread', async () => {
    const { w } = await open(`?thread=${P1}`);
    handlers[`POST /api/admin/inbox/${P1}/done`] = () => json(200, { ok: true });
    await w.findAll('button').find((b) => b.text() === 'Mark done')!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.path === `/api/admin/inbox/${P1}/done`)!.body).toEqual({ done: true });
    await w.findAll('button').find((b) => b.text() === 'Mark unread')!.trigger('click');
    await flushPromises();
    expect(calls.filter((c) => c.path === `/api/admin/inbox/${P1}/read`).at(-1)!.body).toEqual({ read: false });
  });

  it('adds a private note, shown with words that say only the team sees it', async () => {
    const { w } = await open(`?thread=${P1}`);
    handlers[`POST /api/admin/inbox/${P1}/notes`] = (b) => {
      threadItems = [...threadItems, it1({ id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', kind: 'note', area: 'note', body: b.body, authorName: 'owner@trts.example', read: true })];
      return json(201, { noteId: 'x' });
    };
    await w.findAll('button').find((b) => b.text() === 'Add private note')!.trigger('click');
    await w.get('.note-form textarea').setValue('Prefers calls');
    await w.get('.note-form').trigger('submit');
    await flushPromises();
    expect(calls.find((c) => c.path === `/api/admin/inbox/${P1}/notes`)!.body).toEqual({ body: 'Prefers calls' });
    const note = w.get('.entry.k-note');
    expect(note.text()).toContain('Private note: only your team sees this');
    expect(note.text()).toContain('Prefers calls');
  });

  it('makes a task from a client message once, then links to Today; replies and notes are hidden from the assistant', async () => {
    const { w } = await open(`?thread=${P1}`);
    handlers[`POST /api/admin/inbox/messages/${M2}/task`] = () => {
      threadItems = threadItems.map((i) => (i.id === M2 ? { ...i, taskId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee' } : i));
      return json(201, { id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', existing: false });
    };
    const buttons = () => w.findAll('button').filter((b) => b.text().startsWith('Create task'));
    expect(buttons()).toHaveLength(2);
    await buttons()[1]!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.path === `/api/admin/inbox/messages/${M2}/task`)!.body).toEqual({ dueOn: null });
    expect(w.find('.task-link').text()).toBe('Task is on Today');
    expect(buttons()).toHaveLength(1);

    document.body.innerHTML = '';
    as('assistant');
    const r = await open(`?thread=${P1}`);
    expect(r.w.find('.composer').exists()).toBe(false);
    expect(r.w.findAll('button').some((b) => b.text().startsWith('Create task') || b.text() === 'Add private note')).toBe(false);
    expect(r.w.text()).toContain('You can read this conversation.');
  });
});

describe('a client\'s Messages tab', () => {
  it('shows the project conversation and notes only, at the newest, with the divider', async () => {
    threadItems = [it1({ area: 'step', context: 'Sign it', id: 'ffffffff-ffff-4fff-8fff-ffffffffffff' }), ...threadItems];
    const w = mount(InboxThread, { props: { projectId: P1, canWrite: true, onlyMessages: true, bare: true }, global: { plugins: [makeRouter()] }, attachTo: document.body });
    await flushPromises();
    expect(w.findAll('.entry')).toHaveLength(2);
    expect(w.find('.unread-divider').exists()).toBe(true);
    expect(w.find('.thread-head').exists()).toBe(false);
    await noAxeViolations(w.element);
  });
});

describe('Today and the menu', () => {
  it('lists a task made from a message with a link back to it, and nothing else about tasks', async () => {
    const T1 = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
    const T2 = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
    const task = (id: string, title: string) => ({ id, title, dueOn: null, done: false, organizationId: O1, organizationName: 'Harbor Health' });
    handlers['GET /api/admin/crm/today'] = () => json(200, { tasks: [task(T1, 'Reply to Harbor Health: Can we move the call?'), task(T2, 'Unrelated task')], followUps: [], calls: [], clientSteps: [] });
    handlers['GET /api/admin/inbox/task-links'] = () => json(200, { links: [{ taskId: T1, projectId: P1, commentId: M2 }] });
    const router = makeRouter();
    const w = mount(TodayView, { global: { plugins: [router] } });
    await flushPromises();
    const sec = w.get('section[aria-labelledby="tasks-h"]');
    expect(sec.text()).toContain('Reply to Harbor Health: Can we move the call?');
    expect(sec.text()).not.toContain('Unrelated task');
    expect(sec.get('a').attributes('href')).toBe(`/admin/inbox?thread=${P1}`);
  });

  it('calls the menu item Inbox and keeps the old Notifications address working', async () => {
    expect(STAFF_MAIN.find((i) => i.name === 'admin-inbox')!.label).toBe('Inbox');
    expect(STAFF_MAIN.some((i) => i.label === 'Notifications')).toBe(false);
    const old = appRouter.getRoutes().find((r) => r.name === 'admin-notifications')!;
    expect(old.path).toBe('/admin/notifications');
    expect(old.redirect).toEqual({ name: 'admin-inbox' });
    expect(appRouter.resolve({ name: 'admin-notifications' }).href).toBe('/admin/notifications');
  });
});
