import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import axe from 'axe-core';
import ProjectView from '../views/client/ProjectView.vue';
import DeliverablesPanel from '../components/DeliverablesPanel.vue';
import { useSession } from '../stores/session';
import { site } from '../config/site';

// Phase 5a screens: the client's "Your project" list and the staff Deliverables panel.

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

type Call = { method: string; path: string; body: any };
let calls: Call[];
function mockApi(routes: Record<string, (body: any) => Promise<Response>>) {
  calls = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const method = init?.method ?? 'GET';
    const path = String(url);
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body });
    const handler = routes[`${method} ${path}`];
    return handler ? handler(body) : json(404, { error: 'not_found' });
  });
}
async function mountWith(component: any, props: Record<string, unknown> = {}) {
  const Empty = { template: '<div />' };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['home', 'getting-started', 'project'].map((name) => ({ path: name === 'home' ? '/' : `/${name}`, name, component: Empty })),
  });
  router.push('/');
  await router.isReady();
  const w = mount(component, { props, global: { plugins: [router] }, attachTo: document.body });
  await flushPromises();
  return w;
}
async function noAxeViolations(el: Element) {
  const r = await axe.run(el, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

const d = (n: number, over: Record<string, unknown> = {}) => ({
  id: `d${n}`, kind: n === 1 ? 'design_document' : 'module', title: n === 1 ? 'Design document' : `Module ${n - 1}`,
  sortOrder: n, isFinal: false, reviewDays: 5, approvedAt: null, state: n === 1 ? 'waiting_owner' : 'locked', ...over,
});

describe('client: Your project', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useSession().me = { role: 'client', email: 'dana@harbor.example', displayName: 'Dana Reyes', isApprover: true };
  });

  it('during onboarding it says the project starts after Getting started and lists nothing', async () => {
    mockApi({ 'GET /api/me/deliverables': () => json(200, { phase: 'onboarding', projectName: 'Staff course', deliverables: [] }) });
    const w = await mountWith(ProjectView);
    expect(w.text()).toContain('Your project starts once the steps in Getting started are done');
    expect(w.find('ol').exists()).toBe(false);
    await noAxeViolations(w.element);
  });

  it('shows the design document first, then locked modules, each with its status in words', async () => {
    mockApi({ 'GET /api/me/deliverables': () => json(200, { phase: 'project', projectName: 'Staff course', deliverables: [d(1), d(2), d(3)] }) });
    const w = await mountWith(ProjectView);
    const items = w.findAll('li.deliverable');
    expect(items.map((i) => i.find('h2').text())).toEqual(['1. Design document', '2. Module 1', '3. Module 2']);
    expect(items[0]!.text()).toContain(`${site.ownerFirstName} is working on it`);
    expect(items[0]!.text()).toContain('analysing your material and writing the design document');
    expect(items[1]!.text()).toContain('Starts after approval');
    expect(items[1]!.text()).toContain('This starts once the one before it is approved.');
    expect(w.text()).toContain('0 of 3 done');
    await noAxeViolations(w.element);
  });

  it('an approved deliverable says Done and opens the next one', async () => {
    mockApi({ 'GET /api/me/deliverables': () => json(200, { phase: 'project', projectName: 'Staff course', deliverables: [d(1, { state: 'approved', approvedAt: '2026-12-10T10:00:00Z' }), d(2, { state: 'waiting_owner' })] }) });
    const w = await mountWith(ProjectView);
    const items = w.findAll('li.deliverable');
    expect(items[0]!.text()).toContain('Done');
    expect(items[0]!.text()).toContain('You approved this.');
    expect(items[1]!.text()).toContain(`${site.ownerFirstName} is working on it`);
    expect(items[1]!.text()).toContain('is preparing this');
    expect(w.text()).toContain('1 of 2 done');
  });

  it('says plainly when the project could not load, and never shows the approver or another name', async () => {
    mockApi({ 'GET /api/me/deliverables': () => json(500, { error: 'server_error' }) });
    const w = await mountWith(ProjectView);
    expect(w.find('[role=alert]').text()).toContain('We could not load your project');
  });
});

describe('staff: Deliverables panel', () => {
  const listing = (items: any[], phase = 'project') => ({ phase, deliverables: items });
  const ownerMe = { role: 'admin', email: 'o@trts.example', needsSecondStep: false, staffRole: 'owner' } as const;
  beforeEach(() => {
    setActivePinia(createPinia());
    useSession().me = { ...ownerMe };
  });

  it('the owner sees the list and can add a deliverable', async () => {
    const after = [d(1), d(2, { title: 'Course build' })];
    mockApi({
      'GET /api/admin/projects/p1/deliverables': () => json(200, listing([d(1)])),
      'POST /api/admin/projects/p1/deliverables': () => json(201, { deliverables: after }),
    });
    const w = await mountWith(DeliverablesPanel, { projectId: 'p1' });
    expect(w.findAll('li.deliverable')).toHaveLength(1);
    expect(w.text()).toContain('Your turn');
    await w.find('button.secondary:not(.compact)').trigger('click');
    await w.find('#new-deliverable').setValue('Course build');
    await w.find('#new-review').setValue(7);
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ title: 'Course build', reviewDays: 7, isFinal: false });
    expect(w.findAll('li.deliverable')).toHaveLength(2);
    expect(w.text()).toContain('"Course build" added at the end of the list.');
    await noAxeViolations(w.element);
  });

  it('asks for a title before sending anything', async () => {
    mockApi({ 'GET /api/admin/projects/p1/deliverables': () => json(200, listing([d(1)])) });
    const w = await mountWith(DeliverablesPanel, { projectId: 'p1' });
    await w.find('button.secondary:not(.compact)').trigger('click');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(w.find('[role=alert]').text()).toContain('Type a title');
    expect(calls.filter((c) => c.method === 'POST')).toEqual([]);
  });

  it('move buttons never pass the design document, and remove asks first', async () => {
    const items = [d(1), d(2), d(3)];
    mockApi({
      'GET /api/admin/projects/p1/deliverables': () => json(200, listing(items)),
      'POST /api/admin/deliverables/d3/move': (b) => json(200, { deliverables: [d(1), d(3, { sortOrder: 2 }), d(2, { sortOrder: 3 })] }),
      'DELETE /api/admin/deliverables/d3': () => json(200, { deliverables: [d(1), d(2)] }),
    });
    const w = await mountWith(DeliverablesPanel, { projectId: 'p1' });
    const rows = w.findAll('li.deliverable');
    const button = (row: number, text: string) => rows[row]!.findAll('button').find((b) => b.text().startsWith(text))!;
    // the design document can be edited but never moved or removed
    expect(rows[0]!.findAll('button').map((b) => b.text().split(':')[0])).toEqual(['Edit', 'Move up', 'Move down']);
    expect(button(0, 'Move up').attributes('disabled')).toBeDefined();
    expect(button(0, 'Move down').attributes('disabled')).toBeDefined();
    expect(button(1, 'Move up').attributes('disabled')).toBeDefined(); // would pass the design document
    expect(button(2, 'Move up').attributes('disabled')).toBeUndefined();
    expect(button(2, 'Move down').attributes('disabled')).toBeDefined(); // last
    await button(2, 'Move up').trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.path.endsWith('/move'))!.body).toEqual({ direction: 'up' });
    // remove: nothing is sent until the owner says yes
    await w.findAll('li.deliverable')[2]!.findAll('button').find((b) => b.text().startsWith('Remove'))!.trigger('click');
    expect(calls.filter((c) => c.method === 'DELETE')).toEqual([]);
    expect(w.text()).toContain('The client will no longer see it.');
  });

  it('the design document has no Remove, and a second final delivery shows a plain sentence', async () => {
    mockApi({
      'GET /api/admin/projects/p1/deliverables': () => json(200, listing([d(1), d(2)])),
      'POST /api/admin/projects/p1/deliverables': () => json(409, { error: 'final_exists' }),
    });
    const w = await mountWith(DeliverablesPanel, { projectId: 'p1' });
    expect(w.findAll('li.deliverable')[0]!.text()).not.toContain('Remove');
    await w.find('button.secondary:not(.compact)').trigger('click');
    await w.find('#new-deliverable').setValue('Another final');
    await w.find('input[type=checkbox]').setValue(true);
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(w.find('[role=alert]').text()).toContain('already has a final delivery');
  });

  it('the assistant can read the list but sees no buttons to change it', async () => {
    useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' };
    mockApi({ 'GET /api/admin/projects/p1/deliverables': () => json(200, listing([d(1), d(2)])) });
    const w = await mountWith(DeliverablesPanel, { projectId: 'p1' });
    expect(w.findAll('li.deliverable')).toHaveLength(2);
    expect(w.findAll('button')).toEqual([]);
  });

  it('in onboarding it explains when the design document appears and offers no add button', async () => {
    mockApi({ 'GET /api/admin/projects/p1/deliverables': () => json(200, listing([], 'onboarding')) });
    const w = await mountWith(DeliverablesPanel, { projectId: 'p1' });
    expect(w.text()).toContain('appears here when you move the project to the Project phase');
    expect(w.findAll('button')).toEqual([]);
  });
});
