import axe from 'axe-core';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import InboxThread from '../components/InboxThread.vue';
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
const M3 = 'cccccccc-cccc-4ccc-8ccc-cccccccccc03';
const T3 = 'dddddddd-dddd-4ddd-8ddd-dddddddddd03';
const O1 = '33333333-3333-4333-8333-333333333333';
const item = (o: Record<string, unknown> = {}) => ({
  id: M2, kind: 'message', projectId: P1, organizationId: O1, organizationName: 'Harbor Health', projectName: 'Harbor course', area: 'message', context: null,
  body: 'Can we move the call?', createdAt: '2026-12-08T15:00:00Z', authorName: 'Dana Reyes', read: false, done: false, waiting: true, taskId: null, dueOn: null, ...o,
});
const it1 = (o: Record<string, unknown> = {}) => ({ id: M1, kind: 'client', area: 'message', context: null, body: 'Old question', createdAt: '2026-12-07T15:00:00Z', authorName: 'Dana Reyes', read: true, taskId: null, ...o });
const thread = (items: unknown[], o: Record<string, unknown> = {}) => ({
  projectId: P1, projectName: 'Harbor course', closed: false, organizationId: O1, organizationName: 'Harbor Health', done: false, items, ...o,
});
let calls: { method: string; path: string; body: any }[];
let listItems: any[];
let filterCounts = { open: 3, unread: 2, waiting: 1, done: 0 };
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
    if (key === 'GET /api/admin/inbox/items') return json(200, { tabs: { all: listItems.length, comments: 1, messages: 1, tasks: 1 }, filters: filterCounts, items: listItems });
    if (/^POST \/api\/admin\/inbox\/items\/[^/]+\/state$/.test(key)) return json(200, { ok: true });
    if (key === `GET /api/admin/inbox/${P1}`) return json(200, thread(threadItems));
    if (key === 'GET /api/admin/inbox/task-links') return json(200, { links: [] });
    if (key.startsWith('POST /api/admin/inbox/') && key.endsWith('/read')) return json(200, { ok: true });
    if (key === 'GET /api/admin/team/summary') return json(200, { teamUnread: 0, mentionsUnread: 0, totalUnread: 0, channels: [], records: [], staff: [] });
    if (key === 'GET /api/admin/notifications') return json(200, { unread: 0, items: [] });
    return json(404, { error: 'not_found' });
  });
}
function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/inbox', name: 'admin-inbox', component: { template: '<p>i</p>' } },
      { path: '/admin/messages', name: 'admin-messages', component: { template: '<p>m</p>' } },
      { path: '/admin/projects', name: 'admin-projects', component: { template: '<p>p</p>' } },
      { path: '/admin/clients', name: 'admin', component: { template: '<p>c</p>' } },
      { path: '/admin/today', name: 'admin-today', component: { template: '<p>today</p>' } },
      { path: '/admin/calendar', name: 'admin-calendar', component: { template: '<p>calendar</p>' } },
      { path: '/admin/pipeline', name: 'admin-pipeline', component: { template: '<p>pipeline</p>' } },
      { path: '/admin/tasks', name: 'admin-tasks', component: { template: '<p>tasks</p>' } },
      { path: '/admin/accounting/invoices', name: 'admin-accounting-invoices', component: { template: '<p>invoices</p>' } },
      { path: '/admin/email', name: 'admin-email', component: { template: '<p>email</p>' } },
      { path: '/admin/contacts/:id', name: 'organization', component: { template: '<p>contact</p>' } },
      { path: '/admin/organizations/:id/project', name: 'organization-project', component: { template: '<p>project</p>' } },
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
  const w = mount(InboxThread, { props: { projectId: P1, canWrite: useSession().isOwner }, global: { plugins: [router] }, attachTo: document.body });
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
  listItems = [
    item(),
    item({ id: M3, kind: 'comment', area: 'step', context: 'Sign it', body: 'About the signing', waiting: false, read: true }),
    item({ id: T3, kind: 'task', body: 'Reply to Harbor Health: Old question', dueOn: '2026-12-11', waiting: true, read: true }),
  ];
  filterCounts = { open: 3, unread: 2, waiting: 1, done: 0 };
  threadItems = [it1(), it1({ id: M2, body: 'Can we move the call?', read: false, createdAt: '2026-12-08T15:00:00Z' })];
  mockApi();
  as('owner');
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('reading and replying on the same page', () => {
  it('says what is missing instead of sending an empty reply, and keeps the text when sending fails', async () => {
    const { w } = await open(`?thread=${P1}`);
    await w.get('.reply-box').trigger('submit');
    expect(w.text()).toContain('Write your reply first.');
    handlers[`POST /api/admin/projects/${P1}/comments`] = () => json(500, { error: 'server_error' });
    await w.get('textarea').setValue('Hello');
    await w.get('.reply-box').trigger('submit');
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

  it('marks one message unread from its own button', async () => {
    const { w } = await open(`?thread=${P1}`);
    const id = threadItems.find((x) => x.kind === 'client')!.id;
    handlers[`POST /api/admin/inbox/items/${id}/state`] = () => json(200, { ok: true });
    await w.findAll('.entry button').find((b) => b.text().startsWith('Mark unread'))!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.path === `/api/admin/inbox/items/${id}/state`)!.body).toEqual({ read: false });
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
    expect(r.w.find('.reply-box').exists()).toBe(false);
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

describe('opening one message in place', () => {
  it('scrolls to the message named in the address and flashes it, instead of the newest', async () => {
    document.body.innerHTML = '';
    const w = mount(InboxThread, { props: { projectId: P1, canWrite: true, bare: true, focus: M2 }, global: { plugins: [makeRouter()] }, attachTo: document.body });
    await flushPromises();
    const el = document.getElementById(`entry-${M2}`);
    expect(el).not.toBeNull();
    expect(el!.classList.contains('target-flash')).toBe(true);
    w.unmount();
  });
});

describe('Today and the menu', () => {
  it('lists a task made from a message with a link back to it; the other task has no such link', async () => {
    const T1 = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
    const T2 = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
    const task = (id: string, title: string) => ({ id, title, dueOn: null, done: false, organizationId: O1, organizationName: 'Harbor Health' });
    handlers['GET /api/admin/today'] = () => json(200, { tasks: [task(T1, 'Reply to Harbor Health: Can we move the call?'), task(T2, 'Unrelated task')], followUps: [], calls: [], clientSteps: [] });
    handlers['GET /api/admin/inbox/task-links'] = () => json(200, { links: [{ taskId: T1, projectId: P1, commentId: M2 }] });
    const router = makeRouter();
    const w = mount(TodayView, { global: { plugins: [router] } });
    await flushPromises();
    const sec = w.get('section[aria-labelledby="next-h"]');
    expect(sec.text()).toContain('Reply to Harbor Health: Can we move the call?');
    expect(sec.text()).toContain('Unrelated task');
    const message = sec.findAll('a').find((a) => a.text().includes('Reply to Harbor Health'))!;
    // opens the message itself on the client's page, not the Messages overview
    expect(message.attributes('href')).toBe(`/admin/organizations/${O1}/project?tab=messages&message=${M2}`);
    expect(sec.findAll('a').filter((a) => a.text().includes('Unrelated task')).every((a) => !a.attributes('href')?.includes('thread='))).toBe(true);
  });

  it('has no Client inbox menu item; old inbox and Notifications addresses land in Messages', async () => {
    expect(STAFF_MAIN.some((i) => i.name === 'admin-inbox')).toBe(false);
    const inbox = appRouter.getRoutes().find((r) => r.name === 'admin-inbox')!;
    const go = inbox.redirect as (to: { query: Record<string, string> }) => unknown;
    expect(go({ query: { thread: 'p1' } })).toEqual({ name: 'admin-messages', query: { project: 'p1' } });
    expect(go({ query: {} })).toEqual({ name: 'admin-messages', query: {} });
    expect(STAFF_MAIN.some((i) => i.label === 'Notifications')).toBe(false);
    const old = appRouter.getRoutes().find((r) => r.name === 'admin-notifications')!;
    expect(old.path).toBe('/admin/notifications');
    expect(old.redirect).toEqual({ name: 'admin-inbox' });
    expect(appRouter.resolve({ name: 'admin-notifications' }).href).toBe('/admin/notifications');
  });
});
