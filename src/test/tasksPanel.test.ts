import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import TodayView from '../views/admin/TodayView.vue';
import { useSession } from '../stores/session';

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const O1 = '11111111-1111-4111-8111-111111111111';
const T1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const T2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const stubs = { RouterLink: { props: ['to'], template: '<a class="rl"><slot /></a>' } };
const as = (role: 'owner' | 'assistant') => { useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: role }; };
let tasks: any[] = [];
const posts: { url: string; body: any }[] = [];
const contact = { organizationId: O1, name: 'Harbor Health', lifecycle: 'client', tags: [], source: null, origin: null, contactName: 'Ana', stage: null, followUpOn: null, lastActivityAt: null, portalStage: null, active: true, emails: [], people: [], possibleDuplicateOf: null };

beforeEach(() => {
  setActivePinia(createPinia());
  posts.length = 0;
  tasks = [
    { id: T1, title: 'Send the revised agreement', dueOn: '2026-12-15', done: false, organizationId: O1, organizationName: 'Harbor Health' },
    { id: T2, title: 'Renew the domain', dueOn: null, done: false, organizationId: null, organizationName: null },
  ];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const p = String(url);
    if (init?.method === 'POST') posts.push({ url: p, body: JSON.parse(String(init.body)) });
    if (p === '/api/admin/crm/tasks') { tasks.push({ id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', title: posts.at(-1)!.body.title, dueOn: posts.at(-1)!.body.dueOn, done: false, organizationId: null, organizationName: null }); return json({ id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' }, 201); }
    if (p.endsWith('/done')) { tasks = tasks.filter((t) => !p.includes(t.id)); return json({ ok: true }); }
    if (p === '/api/admin/crm/today') return json({ tasks, followUps: [], calls: [], clientSteps: [] });
    if (p === '/api/admin/inbox/task-links') return json({ links: [] });
    if (p.startsWith('/api/admin/crm/contacts')) return json({ contacts: [contact] });
    if (p === '/api/admin/crm/todays-few') return json({ limit: 5, addedToday: 0, items: [] });
    return json({ events: [], items: [], overdue: [] });
  });
});
afterEach(() => vi.restoreAllMocks());

describe('Your tasks on Today', () => {
  it('lists open tasks that are not messages in the Do next list, with a checkbox on each', async () => {
    as('owner');
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    const sec = w.get('section[aria-labelledby="next-h"]');
    expect(sec.text()).toContain('Send the revised agreement');
    expect(sec.text()).toContain('Renew the domain');
    expect(sec.text()).toContain('No due date');
    expect(sec.findAll('.today-list li')).toHaveLength(2);
    expect(sec.findAll('input[type="checkbox"]')).toHaveLength(2);
    expect(sec.find('table').exists()).toBe(false);
    const r = await axe.run(w.element as HTMLElement, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
    w.unmount();
  });

  it('has no add-task form: tasks are added on the Tasks page', async () => {
    as('owner');
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    expect(w.find('form.task-add').exists()).toBe(false);
    expect(w.find('#task-title').exists()).toBe(false);
    w.unmount();
  });

  it('marks a task done and drops it from the list', async () => {
    as('owner');
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    await w.get('section[aria-labelledby="next-h"] input[aria-label="Mark done: Send the revised agreement"]').trigger('change');
    await flushPromises();
    expect(posts[0]!.url).toBe(`/api/admin/crm/tasks/${T1}/done`);
    expect(w.get('section[aria-labelledby="next-h"] .today-list').text()).not.toContain('Send the revised agreement');
    w.unmount();
  });

  it('shows the assistant the list with no add form and no Done buttons', async () => {
    as('assistant');
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    const sec = w.get('section[aria-labelledby="next-h"]');
    expect(sec.text()).toContain('Renew the domain');
    expect(sec.find('form').exists()).toBe(false);
    expect(sec.findAll('input, button:not(.th-sort)')).toHaveLength(0);
    w.unmount();
  });

  it('shows no task rows when there are no tasks, and the Do next panel says so', async () => {
    as('assistant');
    tasks = [];
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    expect(w.get('section[aria-labelledby="next-h"]').text()).not.toContain('Renew the domain');
    expect(w.get('section[aria-labelledby="next-h"]').text()).toContain('Nothing is waiting on you');
    w.unmount();
  });
});
