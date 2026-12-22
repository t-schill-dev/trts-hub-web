import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TasksView from '../views/admin/TasksView.vue';
import TodayView from '../views/admin/TodayView.vue';
import { useSession } from '../stores/session';
import { site } from '../config/site';

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const O = '11111111-1111-4111-8111-111111111111';
// Days are counted in the business time zone, as the page does (a UTC date is a day ahead on Eastern evenings).
const day = (n: number) => new Intl.DateTimeFormat('en-CA', { timeZone: site.timeZone }).format(new Date(Date.now() + n * 86_400_000));
const task = (i: number, over: Record<string, unknown> = {}) => ({ id: `t${i}`, title: `Task ${i}`, dueOn: null, done: false, doneAt: null, organizationId: null, organizationName: null, ...over });
let list: unknown[];
const stubs = { RouterLink: { template: '<a><slot /></a>' } };
const as = (role: 'owner' | 'assistant') => { useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: role }; };

beforeEach(() => {
  setActivePinia(createPinia());
  list = [
    task(1, { dueOn: day(-3), organizationId: O, organizationName: 'Harbor Health' }), task(2, { dueOn: day(0) }), task(3, { dueOn: day(5) }), task(4),
    task(5, { done: true, doneAt: new Date().toISOString() }),
  ];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    const p = String(url);
    if (p === '/api/admin/crm/tasks') return json({ tasks: list });
    if (p === '/api/admin/crm/today') return json({ tasks: list.filter((t: any) => !t.done), followUps: [], calls: [], clientSteps: [] });
    if (p === '/api/admin/inbox/task-links') return json({ links: [] });
    if (p.startsWith('/api/admin/inbox/items')) return json({ tabs: { all: 1, comments: 0, messages: 1, tasks: 0 }, filters: { open: 1, unread: 1, waiting: 1, done: 0 }, items: [{ id: 'm1', kind: 'message', projectId: 'p1', organizationId: O, organizationName: 'Harbor Health', projectName: 'Course', area: 'message', context: null, body: 'Can we move the call?', createdAt: '2026-12-21T15:00:00Z', authorName: 'Dana', read: false, done: false, waiting: true, taskId: null, dueOn: null }] });
    if (p.startsWith('/api/admin/crm/contacts')) return json({ contacts: [] });
    if (p === '/api/admin/crm/todays-few') return json({ limit: 5, addedToday: 0, items: [] });
    return json({ events: [], items: [], overdue: [] });
  });
});
afterEach(() => vi.restoreAllMocks());

describe('the Tasks page', () => {
  it('shows four counts and the open tasks, most urgent first; a tile filters the list', async () => {
    as('owner');
    const w = mount(TasksView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    const tiles = w.findAll('.tile').map((t) => t.text());
    expect(tiles[0]).toContain('Open');
    expect(tiles[0]).toContain('4');
    expect(tiles[1]).toContain('Due today');
    expect(tiles[2]).toContain('Overdue');
    expect(tiles[3]).toContain('Finished');
    expect(w.findAll('tbody th').map((t) => t.text())).toEqual(['Task 1', 'Task 2', 'Task 4', 'Task 3']);
    await w.findAll('.tile')[2]!.trigger('click');
    expect(w.findAll('tbody th').map((t) => t.text())).toEqual(['Task 1']);
    await w.get('#t-filter').setValue('open');
    expect(w.find('.fm-badge').exists()).toBe(false);
    await w.findAll('.tile')[3]!.trigger('click');
    expect(w.findAll('tbody th').map((t) => t.text())).toEqual(['Task 5']);
    w.unmount();
  });

  it('searches, and only the owner sees Done and Add task', async () => {
    as('assistant');
    const w = mount(TasksView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    expect(w.findAll('button').some((b) => b.text().startsWith('Done') || b.text() === 'Add task')).toBe(false);
    await w.get('#t-search').setValue('harbor');
    expect(w.findAll('tbody th').map((t) => t.text())).toEqual(['Task 1']);
    w.unmount();
  });
});

describe('editing a task on the Tasks page', () => {
  it('opens the task in place and saves its words, date and contact', async () => {
    as('owner');
    const sent: { path: string; body: unknown }[] = [];
    const base = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation((url, init) => {
      if (init?.method === 'PATCH') { sent.push({ path: String(url), body: JSON.parse(String(init.body)) }); return json({ ok: true }); }
      return base(url, init);
    });
    const w = mount(TasksView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    await w.findAll('button').find((b) => b.text().startsWith('Edit'))!.trigger('click');
    await w.get('input[id^="e-title-"]').setValue('Reworded');
    await w.get('input[id^="e-due-"]').setValue('2026-12-30');
    await w.get('tr.editing form').trigger('submit');
    await flushPromises();
    expect(sent).toEqual([{ path: '/api/admin/crm/tasks/t1', body: { title: 'Reworded', dueOn: '2026-12-30', organizationId: O } }]);
    expect(w.text()).toContain('Saved: Reworded');
    w.unmount();
  });

  it('asks for words instead of saving an empty title, and the assistant has no Edit button', async () => {
    as('owner');
    const w = mount(TasksView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    await w.findAll('button').find((b) => b.text().startsWith('Edit'))!.trigger('click');
    await w.get('input[id^="e-title-"]').setValue('  ');
    await w.get('tr.editing form').trigger('submit');
    expect(w.text()).toContain('Type what the task is.');
    w.unmount();
    as('assistant');
    const w2 = mount(TasksView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    expect(w2.findAll('button').some((b) => b.text().startsWith('Edit'))).toBe(false);
    w2.unmount();
  });
});

describe('Today shows only the most urgent tasks', () => {
  it('caps the Tasks column at four and links to all of them', async () => {
    as('owner');
    list = Array.from({ length: 7 }, (_, i) => task(i + 1, { dueOn: day(i - 3) }));
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    const col = w.get('section[aria-labelledby="tasks-group-h"]');
    expect(col.findAll('li').map((li) => li.text()).filter((t) => t.includes('Task '))).toHaveLength(4);
    expect(col.text()).toContain('See all 7 tasks');
    expect(w.text()).toContain('These tasks need your attention');
    expect(w.find('form.task-add').exists()).toBe(false); // tasks are added on the Tasks page, not on Today
    expect(w.find('section[aria-labelledby="health-h"]').exists()).toBe(true);
    w.unmount();
  });

  it('lists the newest unread client messages and links to all unread', async () => {
    as('owner');
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    const card = w.get('section[aria-labelledby="new-h"]');
    expect(card.text()).toContain('New from clients');
    expect(card.text()).toContain('Harbor Health');
    expect(card.text()).toContain('Can we move the call?');
    expect(card.text()).toContain('Open all unread');
    w.unmount();
  });
});
