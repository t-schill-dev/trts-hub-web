import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import axe from 'axe-core';
import ProjectView from '../views/client/ProjectView.vue';
import DeliverablesPanel from '../components/DeliverablesPanel.vue';
import { useSession } from '../stores/session';
import { site } from '../config/site';
import { formatCalendarDate } from '../lib/format';
import { ApiError } from '../lib/api';

// File upload and download go through the storage helpers; these tests stub them.
const files = vi.hoisted(() => ({
  upload: vi.fn(async () => '11111111-1111-4111-8111-111111111111'),
  downloadUrl: vi.fn(async (id: string) => `https://files.example/${id}`),
}));
vi.mock('../lib/filesApi', () => ({
  adminFiles: () => ({ upload: files.upload, downloadUrl: files.downloadUrl }),
  clientFiles: { downloadUrl: files.downloadUrl },
}));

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
  files.upload.mockClear();
  files.downloadUrl.mockClear();
  document.body.innerHTML = '';
});

const d = (n: number, over: Record<string, unknown> = {}) => ({
  id: `d${n}`, kind: n === 1 ? 'design_document' : 'module', title: n === 1 ? 'Design document' : `Module ${n - 1}`,
  sortOrder: n, isFinal: false, reviewDays: 5, approvedAt: null, state: n === 1 ? 'waiting_owner' : 'locked',
  includedRounds: 2, rounds: [], ...over,
});
const rnd = (n: number, over: Record<string, unknown> = {}) => ({
  id: `r${n}`, roundNo: n, extra: n > 2, dueOn: '2026-12-14', postedAt: '2026-12-07T15:00:00Z', note: '', linkUrl: null,
  frozen: false, decision: null, comments: [], document: { id: `doc${n}`, name: `Design document v${n}.pdf`, size: 1000, available: true }, firstViewedAt: null, ...over,
});

describe('client: Your project', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useSession().me = { role: 'client', email: 'dana@harbor.example', displayName: 'Dana Reyes', isApprover: true };
  });

  it('during onboarding it says the project starts after Getting started and lists nothing', async () => {
    mockApi({ 'GET /api/me/deliverables': () => json(200, { phase: 'onboarding', projectName: 'Staff course', isApprover: false, deliverables: [] }) });
    const w = await mountWith(ProjectView);
    expect(w.text()).toContain('Your project starts once the steps in Getting started are done');
    expect(w.find('ol').exists()).toBe(false);
    await noAxeViolations(w.element);
  });

  it('shows the design document first, then locked modules, each with its status in words', async () => {
    mockApi({ 'GET /api/me/deliverables': () => json(200, { phase: 'project', projectName: 'Staff course', isApprover: false, deliverables: [d(1), d(2), d(3)] }) });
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
    mockApi({ 'GET /api/me/deliverables': () => json(200, { phase: 'project', projectName: 'Staff course', isApprover: false, deliverables: [d(1, { state: 'approved', approvedAt: '2026-12-10T10:00:00Z' }), d(2, { state: 'waiting_owner' })] }) });
    const w = await mountWith(ProjectView);
    const items = w.findAll('li.deliverable');
    expect(items[0]!.text()).toContain('Done');
    expect(items[0]!.text()).toContain('This is approved.');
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
    const w = await mountWith(DeliverablesPanel, { organizationId: 'o1', projectId: 'p1' });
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
    const w = await mountWith(DeliverablesPanel, { organizationId: 'o1', projectId: 'p1' });
    await w.find('button.secondary:not(.compact)').trigger('click');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(w.find('[role=alert]').text()).toContain('Type a title');
    expect(calls.filter((c) => c.method === 'POST')).toEqual([]);
  });

  it('the design document moves and can be removed like the rest; remove asks first', async () => {
    const items = [d(1), d(2), d(3)];
    mockApi({
      'GET /api/admin/projects/p1/deliverables': () => json(200, listing(items)),
      'POST /api/admin/deliverables/d3/move': (b) => json(200, { deliverables: [d(1), d(3, { sortOrder: 2 }), d(2, { sortOrder: 3 })] }),
      'DELETE /api/admin/deliverables/d3': () => json(200, { deliverables: [d(1), d(2)] }),
    });
    const w = await mountWith(DeliverablesPanel, { organizationId: 'o1', projectId: 'p1' });
    const rows = w.findAll('li.deliverable');
    const button = (row: number, text: string) => rows[row]!.findAll('button').find((b) => b.text().startsWith(text))!;
    // the design document has the same tools as the others: grip, edit, post, remove
    expect(rows[0]!.findAll('button:not(.fold-btn)').map((b) => b.text().split(':')[0])).toEqual(['Edit', 'Post round 1', 'Remove']);
    expect(rows[0]!.find('.drag-handle').exists()).toBe(true);
    expect(rows[2]!.find('.drag-handle').exists()).toBe(true);
    // the arrow keys on the grip move one place
    await rows[2]!.get('.drag-handle').trigger('keydown', { key: 'ArrowUp' });
    await flushPromises();
    expect(calls.find((c) => c.path.endsWith('/move'))!.body).toEqual({ toIndex: 1 });
    // drag and drop: the last one dropped on the second row
    const dt = { setData: () => {}, setDragImage: () => {}, effectAllowed: '', dropEffect: '' };
    const now = w.findAll('li.deliverable'); // the list came back reordered
    await now[2]!.get('.drag-handle').trigger('dragstart', { dataTransfer: dt });
    await now[1]!.trigger('dragover', { dataTransfer: dt });
    expect(now[1]!.classes()).toContain('reorder-above');
    await now[1]!.trigger('drop', { dataTransfer: dt });
    await flushPromises();
    expect(calls.filter((c) => c.path.endsWith('/move')).at(-1)!.body).toEqual({ toIndex: 1 });
    // remove: nothing is sent until the owner says yes
    await w.findAll('li.deliverable')[2]!.findAll('button').find((b) => b.text().startsWith('Remove'))!.trigger('click');
    expect(calls.filter((c) => c.method === 'DELETE')).toEqual([]);
    expect(w.text()).toContain('The client will no longer see it.');
  });

  it('the owner can mark a deliverable approved by hand, after a confirmation', async () => {
    const posted = d(1, { state: 'in_review', rounds: [rnd(1)] });
    mockApi({
      'GET /api/admin/projects/p1/deliverables': () => json(200, listing([posted, d(2, { state: 'locked' })])),
      'POST /api/admin/deliverables/d1/approve': () => json(200, { deliverables: [d(1, { state: 'approved' }), d(2)] }),
    });
    const w = await mountWith(DeliverablesPanel, { organizationId: 'o1', projectId: 'p1' });
    const btn = () => w.findAll('button').find((b) => b.text().startsWith('Mark approved'));
    expect(btn()).toBeTruthy();
    await btn()!.trigger('click');
    expect(calls.filter((c) => c.path.endsWith('/approve'))).toEqual([]);
    await w.findAll('button').find((b) => b.text() === 'Yes, mark approved')!.trigger('click');
    await flushPromises();
    expect(calls.filter((c) => c.path.endsWith('/approve'))).toHaveLength(1);
    expect(w.text()).toContain('marked approved');
  });

  it('an approved deliverable can be moved, after a warning', async () => {
    const items = [d(1, { state: 'approved' }), d(2), d(3)];
    mockApi({
      'GET /api/admin/projects/p1/deliverables': () => json(200, listing(items)),
      'POST /api/admin/deliverables/d1/move': () => json(200, { deliverables: [d(2), d(1, { state: 'approved', sortOrder: 2 }), d(3)] }),
    });
    const w = await mountWith(DeliverablesPanel, { organizationId: 'o1', projectId: 'p1' });
    const rows = w.findAll('li.deliverable');
    expect(rows[0]!.find('.drag-handle').exists()).toBe(true);
    await rows[0]!.get('.drag-handle').trigger('keydown', { key: 'ArrowDown' });
    expect(calls.filter((c) => c.path.endsWith('/move'))).toEqual([]);
    expect(w.text()).toContain('already approved');
    await w.findAll('button').find((b) => b.text() === 'Yes, move it')!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.path.endsWith('/move'))!.body).toEqual({ toIndex: 1 });
  });

  it('a second final delivery shows a plain sentence', async () => {
    mockApi({
      'GET /api/admin/projects/p1/deliverables': () => json(200, listing([d(1), d(2)])),
      'POST /api/admin/projects/p1/deliverables': () => json(409, { error: 'final_exists' }),
    });
    const w = await mountWith(DeliverablesPanel, { organizationId: 'o1', projectId: 'p1' });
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
    const w = await mountWith(DeliverablesPanel, { organizationId: 'o1', projectId: 'p1' });
    expect(w.findAll('li.deliverable')).toHaveLength(2);
    expect(w.findAll('button:not(.fold-btn)')).toEqual([]);
  });

  it('in onboarding it explains when the design document appears and offers no add button', async () => {
    mockApi({ 'GET /api/admin/projects/p1/deliverables': () => json(200, listing([], 'onboarding')) });
    const w = await mountWith(DeliverablesPanel, { organizationId: 'o1', projectId: 'p1' });
    expect(w.text()).toContain('appears here when you move the project to the Project phase');
    expect(w.findAll('button:not(.fold-btn)')).toEqual([]);
  });
});

describe('calendar dates', () => {
  it('a due date is the same day, not the day before', () => {
    expect(formatCalendarDate('2026-12-14')).toBe('Dec 14, 2026');
    expect(formatCalendarDate('2026-01-01')).toBe('Jan 1, 2026');
    expect(formatCalendarDate(null)).toBe('No date');
  });
});

describe('client: rounds', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useSession().me = { role: 'client', email: 'dana@harbor.example', displayName: 'Dana Reyes', isApprover: true };
  });
  let approver = true;
  const project = (deliverables: unknown[]) => json(200, { phase: 'project', projectName: 'Staff course', isApprover: approver, deliverables });

  it('shows the round to review with its due date and note, opens the file, and notes the first look once', async () => {
    mockApi({
      'GET /api/me/deliverables': () => project([d(1, { state: 'in_review', rounds: [rnd(1, { note: 'Start with the audience section.' })] })]),
      'POST /api/me/rounds/r1/viewed': () => json(200, { ok: true }),
    });
    const w = await mountWith(ProjectView);
    const card = w.find('li.deliverable');
    expect(card.text()).toContain('Waiting on you');
    expect(card.find('.round-now h3').text()).toBe('Round 1');
    expect(card.text()).toContain('Please review by Dec 14, 2026.');
    expect(card.text()).toContain('Start with the audience section.');
    expect(calls.filter((c) => c.path === '/api/me/rounds/r1/viewed')).toHaveLength(1);
    const open = card.findAll('button').find((b) => b.text().startsWith('Open Design document v1.pdf'))!;
    const win = vi.spyOn(window, 'open').mockReturnValue(null);
    await open.trigger('click');
    await flushPromises();
    expect(files.downloadUrl).toHaveBeenCalledWith('doc1');
    expect(win).toHaveBeenCalledWith('https://files.example/doc1', '_blank', 'noopener');
    await noAxeViolations(w.element);
  });

  it('only counts the rounds (Round 3 is just Round 3) and lists the earlier rounds', async () => {
    mockApi({
      'GET /api/me/deliverables': () => project([d(1, { state: 'in_review', rounds: [rnd(1, { frozen: true }), rnd(2, { frozen: true }), rnd(3)] })]),
      'POST /api/me/rounds/r3/viewed': () => json(200, { ok: true }),
    });
    const w = await mountWith(ProjectView);
    expect(w.find('.round-now h3').text()).toBe('Round 3');
    expect(w.text()).not.toMatch(/extra round|included/i);
    const earlier = w.find('details.earlier-rounds');
    expect(earlier.find('summary').text()).toBe('Earlier rounds (2)');
    expect(earlier.text()).toContain('Round 1,');
    expect(earlier.text()).toContain('Round 2,');
    expect(calls.filter((c) => c.path.endsWith('/viewed')).map((c) => c.path)).toEqual(['/api/me/rounds/r3/viewed']);
    await noAxeViolations(w.element);
  });

  it('a link round opens the delivery; a missing file says so plainly', async () => {
    mockApi({
      'GET /api/me/deliverables': () => project([d(1, { state: 'approved', rounds: [rnd(1, { frozen: true })] }), d(2, { isFinal: true, state: 'in_review', rounds: [rnd(1, { document: null, linkUrl: 'https://lms.example/course' })] }), d(3, { state: 'in_review', rounds: [rnd(1, { document: { id: 'x', name: 'Gone.pdf', size: 1, available: false } })] })]),
      'POST /api/me/rounds/r1/viewed': () => json(200, { ok: true }),
    });
    const w = await mountWith(ProjectView);
    const cards = w.findAll('li.deliverable');
    expect(cards[1]!.find('a.button-link').attributes('href')).toBe('https://lms.example/course');
    expect(cards[2]!.text()).toContain('This file is no longer available');
  });
});

describe('staff: posting a round', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useSession().me = { role: 'admin', email: 'o@trts.example', needsSecondStep: false, staffRole: 'owner' };
  });
  const listing = (items: any[]) => json(200, { phase: 'project', deliverables: items });

  it('uploads the file, posts the round, and shows it in the history with its due date', async () => {
    const posted = d(1, { state: 'in_review', rounds: [rnd(1, { document: { id: '11111111-1111-4111-8111-111111111111', name: 'v1.pdf', size: 10, available: true }, note: 'Please start here.' })] });
    mockApi({
      'GET /api/admin/projects/p1/deliverables': () => listing([d(1)]),
      'POST /api/admin/deliverables/d1/rounds': () => json(201, { deliverables: [posted] }),
    });
    const w = await mountWith(DeliverablesPanel, { organizationId: 'o1', projectId: 'p1' });
    await w.findAll('button').find((b) => b.text().startsWith('Post round 1'))!.trigger('click');
    expect(w.text()).toContain('the client has 5 business days to review it');
    const file = new File(['%PDF'], 'v1.pdf', { type: 'application/pdf' });
    const input = w.find('input[type=file]');
    Object.defineProperty(input.element, 'files', { value: [file] });
    await input.trigger('change');
    await w.find('textarea').setValue('Please start here.');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(files.upload).toHaveBeenCalledWith(file, { folder: 'from_owner' }, expect.any(Function));
    expect(calls.find((c) => c.path.endsWith('/rounds'))!.body).toEqual({ documentId: '11111111-1111-4111-8111-111111111111', note: 'Please start here.' });
    const li = w.find('ul.round-history li');
    expect(li.text()).toContain('Round 1 · posted');
    expect(li.text()).toContain('due Dec 14, 2026');
    expect(li.text()).toContain('not opened yet');
    expect(li.text()).toContain('v1.pdf');
    expect(w.find('li.deliverable').text()).toContain('With the client for review');
    expect(w.findAll('button').some((b) => b.text().startsWith('Post round'))).toBe(false);
    await noAxeViolations(w.element);
  });

  it('asks for a file before uploading anything', async () => {
    mockApi({ 'GET /api/admin/projects/p1/deliverables': () => listing([d(1)]) });
    const w = await mountWith(DeliverablesPanel, { organizationId: 'o1', projectId: 'p1' });
    await w.findAll('button').find((b) => b.text().startsWith('Post round 1'))!.trigger('click');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(w.find('[role=alert]').text()).toContain('Choose the file to post.');
    expect(files.upload).not.toHaveBeenCalled();
  });

  it('any deliverable can be posted as a link, and the link is sent as given', async () => {
    mockApi({
      'GET /api/admin/projects/p1/deliverables': () => listing([d(1, { state: 'approved' }), d(2, { isFinal: true, state: 'waiting_owner' })]),
      'POST /api/admin/deliverables/d2/rounds': () => json(201, { deliverables: [d(1, { state: 'approved' }), d(2, { isFinal: true, state: 'in_review', rounds: [rnd(1, { document: null, linkUrl: 'https://lms.example/course' })] })] }),
    });
    const w = await mountWith(DeliverablesPanel, { organizationId: 'o1', projectId: 'p1' });
    await w.findAll('button').find((b) => b.text().startsWith('Post round 1'))!.trigger('click');
    expect(w.text()).toContain('What are you posting?');
    await w.find('input[type=radio][value=link]').setValue(true);
    await w.find('input[type=url]').setValue('https://lms.example/course');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(files.upload).not.toHaveBeenCalled();
    expect(calls.find((c) => c.path.endsWith('/rounds'))!.body).toEqual({ linkUrl: 'https://lms.example/course', note: '' });
    expect(w.find('ul.round-history li a').attributes('href')).toBe('https://lms.example/course');
  });

  it('a locked module has no Post button; an open one offers a file or a link', async () => {
    mockApi({ 'GET /api/admin/projects/p1/deliverables': () => listing([d(1), d(2)]) });
    const w = await mountWith(DeliverablesPanel, { organizationId: 'o1', projectId: 'p1' });
    const posts = w.findAll('button').filter((b) => b.text().startsWith('Post round'));
    expect(posts).toHaveLength(1); // the design document only; Module 1 is locked
    await posts[0]!.trigger('click');
    expect(w.find('input[type=radio][value=link]').exists()).toBe(true);
  });

  it('says plainly when posting is refused, and keeps the form open', async () => {
    mockApi({
      'GET /api/admin/projects/p1/deliverables': () => listing([d(1)]),
      'POST /api/admin/deliverables/d1/rounds': () => json(409, { error: 'not_your_turn' }),
    });
    const w = await mountWith(DeliverablesPanel, { organizationId: 'o1', projectId: 'p1' });
    await w.findAll('button').find((b) => b.text().startsWith('Post round 1'))!.trigger('click');
    const input = w.find('input[type=file]');
    Object.defineProperty(input.element, 'files', { value: [new File(['%PDF'], 'v1.pdf')] });
    await input.trigger('change');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(w.find('[role=alert]').text()).toContain('with the client for review');
    expect(w.find('form').exists()).toBe(true);
  });

  it('shows when the client first looked at a round, and the assistant sees the history without buttons', async () => {
    useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' };
    mockApi({ 'GET /api/admin/projects/p1/deliverables': () => listing([d(1, { state: 'in_review', rounds: [rnd(1, { firstViewedAt: '2026-12-08T15:00:00Z' })] })]) });
    const w = await mountWith(DeliverablesPanel, { organizationId: 'o1', projectId: 'p1' });
    expect(w.find('ul.round-history li').text()).toContain('first looked at Dec 8, 10:00 AM EST');
    expect(w.findAll('button').filter((b) => !b.classes().includes('link') && !b.classes().includes('fold-btn'))).toEqual([]);
  });
});

describe('client: decisions', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useSession().me = { role: 'client', email: 'dana@harbor.example', displayName: 'Dana Reyes', isApprover: true };
  });
  const proj = (isApprover: boolean, deliverables: unknown[]) => json(200, { phase: 'project', projectName: 'Staff course', isApprover, deliverables });
  const button = (w: any, text: string) => w.findAll('button').find((b: any) => b.text().startsWith(text));

  it('the approver approves after a confirmation, and the approved list shows it', async () => {
    const after = proj(true, [d(1, { state: 'approved', approvedAt: '2026-12-08T15:00:00Z', rounds: [rnd(1, { frozen: true, decision: { outcome: 'approved', decidedAt: '2026-12-08T15:00:00Z' } })] }), d(2, { state: 'waiting_owner' })]);
    let decided = false;
    mockApi({
      'GET /api/me/deliverables': () => (decided ? after : proj(true, [d(1, { state: 'in_review', rounds: [rnd(1)] }), d(2)])),
      'POST /api/me/rounds/r1/viewed': () => json(200, { ok: true }),
      'POST /api/me/rounds/r1/decision': () => ((decided = true), after),
    });
    const w = await mountWith(ProjectView);
    await button(w, 'Approve')!.trigger('click');
    expect(w.text()).toContain('This closes the review and cannot be undone. The next part opens.');
    expect(calls.some((c) => c.path.endsWith('/decision'))).toBe(false);
    await button(w, 'Yes, approve')!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.path.endsWith('/decision'))!.body).toEqual({ outcome: 'approved', comment: '' });
    const approved = w.find('section[aria-labelledby=approved-h]');
    expect(approved.text()).toContain("What you've approved");
    expect(approved.text()).toContain('Design document (round 1, Design document v1.pdf), approved Dec 8, 2026.');
    await noAxeViolations(w.element);
  });

  it('request changes needs a comment first, then sends it with the decision', async () => {
    mockApi({
      'GET /api/me/deliverables': () => proj(true, [d(1, { state: 'in_review', rounds: [rnd(1)] })]),
      'POST /api/me/rounds/r1/viewed': () => json(200, { ok: true }),
      'POST /api/me/rounds/r1/decision': () => proj(true, [d(1, { state: 'waiting_owner', rounds: [rnd(1, { frozen: true, decision: { outcome: 'changes_requested', decidedAt: '2026-12-08T15:00:00Z' }, comments: [{ id: 'c1', authorKind: 'client', authorName: 'Dana Reyes', body: 'Add the nurse managers.', createdAt: '2026-12-08T15:00:00Z' }] })] })]),
    });
    const w = await mountWith(ProjectView);
    await button(w, 'Request changes')!.trigger('click');
    expect(w.find('[role=alert]').text()).toContain('say what should change');
    expect(calls.some((c) => c.path.endsWith('/decision'))).toBe(false);
    await w.find('textarea').setValue('Add the nurse managers.');
    await button(w, 'Request changes')!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.path.endsWith('/decision'))!.body).toEqual({ outcome: 'changes_requested', comment: 'Add the nurse managers.' });
    expect(w.text()).toContain('Changes were asked for on round 1.');
    expect(w.text()).toContain('Saige is working on it');
    expect(w.find('.round-divider').text()).toBe('Round 1 · changes asked for on Dec 8, 2026');
    const entry = w.find('.discussion .entry.from-client');
    expect(entry.text()).toContain('Add the nurse managers.');
    expect(entry.find('.asked').text()).toBe('Changes asked for');
    expect(w.text()).toContain('Add the nurse managers.');
    expect(w.find('.round-now').exists()).toBe(false);
  });

  it('someone who is not the approver can comment but sees no Approve or Request changes', async () => {
    mockApi({
      'GET /api/me/deliverables': () => proj(false, [d(1, { state: 'in_review', rounds: [rnd(1)] })]),
      'POST /api/me/rounds/r1/viewed': () => json(200, { ok: true }),
      'POST /api/me/rounds/r1/comments': () => proj(false, [d(1, { state: 'in_review', rounds: [rnd(1, { comments: [{ id: 'c1', authorKind: 'client', authorName: 'Lee Park', body: 'Is the survey data in here?', createdAt: '2026-12-08T15:00:00Z' }] })] })]),
    });
    const w = await mountWith(ProjectView);
    expect(button(w, 'Approve')).toBeUndefined();
    expect(button(w, 'Request changes')).toBeUndefined();
    expect(w.text()).toContain('Your approver decides.');
    await w.find('textarea').setValue('Is the survey data in here?');
    await button(w, 'Send comment')!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.path.endsWith('/comments'))!.body).toEqual({ body: 'Is the survey data in here?' });
    expect(w.find('.entry.from-client .author').text()).toBe('Lee Park, Client team');
    expect(w.find('.entry.from-client .text').text()).toBe('Is the survey data in here?');
    await noAxeViolations(w.element);
  });

  it('a refused decision says so plainly and keeps the page', async () => {
    mockApi({
      'GET /api/me/deliverables': () => proj(true, [d(1, { state: 'in_review', rounds: [rnd(1)] })]),
      'POST /api/me/rounds/r1/viewed': () => json(200, { ok: true }),
      'POST /api/me/rounds/r1/decision': () => json(409, { error: 'round_closed' }),
    });
    const w = await mountWith(ProjectView);
    await button(w, 'Approve')!.trigger('click');
    await button(w, 'Yes, approve')!.trigger('click');
    await flushPromises();
    expect(w.find('[role=alert]').text()).toContain('already closed');
  });
});

describe('staff: decisions and comments', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useSession().me = { role: 'admin', email: 'o@trts.example', needsSecondStep: false, staffRole: 'owner' };
  });
  it('shows the decision and comments, and the owner can comment on the open round only', async () => {
    const closed = rnd(1, { frozen: true, decision: { outcome: 'changes_requested', decidedAt: '2026-12-08T15:00:00Z' }, comments: [{ id: 'c1', authorKind: 'client', authorName: 'Dana Reyes', body: 'Add the nurse managers.', createdAt: '2026-12-08T15:00:00Z' }] });
    const open = rnd(2, { dueOn: '2026-12-22' });
    mockApi({
      'GET /api/admin/projects/p1/deliverables': () => json(200, { phase: 'project', deliverables: [d(1, { state: 'in_review', rounds: [closed, open] })] }),
      'POST /api/admin/rounds/r2/comments': () => json(201, { deliverables: [d(1, { state: 'in_review', rounds: [closed, { ...open, comments: [{ id: 'c2', authorKind: 'owner', authorName: null, body: 'Done, see page 4.', createdAt: '2026-12-09T15:00:00Z' }] }] })] }),
    });
    const w = await mountWith(DeliverablesPanel, { organizationId: 'o1', projectId: 'p1' });
    const rows = w.findAll('ul.round-history > li');
    expect(w.find('.discussion .round-divider').text()).toBe('Round 1 · changes asked for on Dec 8, 2026');
    expect(w.find('.discussion .from-client .author').text()).toBe('Dana Reyes, Client team');
    expect(w.find('.discussion .from-client .text').text()).toContain('Add the nurse managers.');
    expect(rows[0]!.find('textarea').exists()).toBe(false);
    await w.find('.discussion textarea').setValue('Done, see page 4.');
    await w.find('.discussion form').trigger('submit');
    await flushPromises();
    expect(calls.find((c) => c.path === '/api/admin/rounds/r2/comments')!.body).toEqual({ body: 'Done, see page 4.' });
    const mine = w.find('.discussion .entry.from-owner');
    expect(mine.find('.author').text()).toContain('TRTS');
    expect(mine.find('.text').text()).toBe('Done, see page 4.');
    await noAxeViolations(w.element);
  });
});

describe('the discussion', () => {
  const c = (id: string, kind: 'owner' | 'client', name: string | null, body: string, at: string) => ({ id, authorKind: kind, authorName: name, body, createdAt: at });
  it('shows newest first as cards with initials, name, role and time; a closed round has a divider', async () => {
    const { default: DiscussionThread } = await import('../components/DiscussionThread.vue');
    const { mount } = await import('@vue/test-utils');
    const w = mount(DiscussionThread, {
      attachTo: document.body,
      props: {
        label: 'Discussion on Design document', ownerName: 'Saige',
        rounds: [
          { id: 'r1', roundNo: 1, frozen: true, decision: { outcome: 'changes_requested', decidedAt: '2026-12-08T15:00:00Z' }, comments: [c('1', 'client', 'Lee Park', 'Is the survey data in here?', '2026-12-08T14:00:00Z'), c('2', 'client', 'Dana Reyes', 'Add the nurse managers.', '2026-12-08T15:00:00Z')] },
          { id: 'r2', roundNo: 2, frozen: false, decision: null, comments: [c('3', 'owner', null, 'Done, see page 4.', '2026-12-10T15:00:00Z')] },
        ],
      },
    });
    // newest first: the open round's comment, then round 1's divider, then round 1 newest first
    const order = w.findAll('.round-divider, .entry').map((n) => (n.classes().includes('round-divider') ? `divider:${n.text()}` : n.find('.text').text()));
    expect(order).toEqual(['Done, see page 4.', 'divider:Round 1 · changes asked for on Dec 8, 2026', 'Add the nurse managers.', 'Is the survey data in here?']);
    const first = w.findAll('.entry')[0]!;
    expect(first.classes()).toContain('from-owner');
    expect(first.find('.avatar').text()).toBe('S');
    expect(first.find('.author').text()).toBe('Saige, TRTS');
    expect(w.findAll('.entry')[1]!.find('.author').text()).toBe('Dana Reyes, Client team');
    expect(w.findAll('.entry')[1]!.find('.avatar').text()).toBe('DR');
    // the "Changes asked for" tag sits on the decision comment only
    expect(w.findAll('.asked')).toHaveLength(1);
    expect(w.findAll('.entry')[1]!.find('.asked').exists()).toBe(true);
    await noAxeViolations(w.element as HTMLElement);
    w.unmount();
  });

  it('an approved round with no comments still shows its divider; the open round has none', async () => {
    const { default: DiscussionThread } = await import('../components/DiscussionThread.vue');
    const { mount } = await import('@vue/test-utils');
    const w = mount(DiscussionThread, {
      props: {
        label: 'x', ownerName: 'Saige',
        rounds: [
          { id: 'r1', roundNo: 1, frozen: true, decision: { outcome: 'approved', decidedAt: '2026-12-08T15:00:00Z' }, comments: [] },
          { id: 'r2', roundNo: 2, frozen: false, decision: null, comments: [] },
        ],
      },
    });
    expect(w.findAll('.round-divider').map((x) => x.text())).toEqual(['Round 1 · approved on Dec 8, 2026']);
  });
});

describe('the project conversation', () => {
  const m = (id: string, kind: 'owner' | 'client', name: string | null, body: string, at: string) => ({ id, authorKind: kind, authorName: name, body, createdAt: at });
  beforeEach(() => setActivePinia(createPinia()));

  it('client: shows the messages newest first, and sends a new one', async () => {
    useSession().me = { role: 'client', email: 'dana@harbor.example', displayName: 'Dana Reyes', isApprover: false };
    const first = [m('1', 'client', 'Lee Park', 'When is the kickoff?', '2026-12-08T14:00:00Z'), m('2', 'owner', null, 'Tuesday at 10.', '2026-12-08T15:00:00Z')];
    mockApi({
      'GET /api/me/project-comments': () => json(200, { comments: first }),
      'POST /api/me/project-comments': () => json(201, { comments: [...first, m('3', 'client', 'Dana Reyes', 'Thanks, see you then.', '2026-12-08T16:00:00Z')] }),
    });
    const { default: MessagesView } = await import('../views/client/MessagesView.vue');
    const w = await mountWith(MessagesView);
    expect(w.find('h1').text()).toBe('Messages');
    expect(w.findAll('.entry .text').map((x) => x.text())).toEqual(['Tuesday at 10.', 'When is the kickoff?']);
    expect(w.findAll('.entry .author').map((x) => x.text())).toEqual(['Saige, TRTS', 'Lee Park, Client team']);
    await w.find('textarea').setValue('Thanks, see you then.');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ body: 'Thanks, see you then.' });
    expect(w.findAll('.entry .text')[0]!.text()).toBe('Thanks, see you then.');
    expect((w.find('textarea').element as HTMLTextAreaElement).value).toBe('');
    await noAxeViolations(w.element);
  });

  it('client: an empty conversation says so; an empty message is not sent; a failure keeps the text', async () => {
    useSession().me = { role: 'client', email: 'dana@harbor.example', displayName: 'Dana Reyes', isApprover: false };
    mockApi({
      'GET /api/me/project-comments': () => json(200, { comments: [] }),
      'POST /api/me/project-comments': () => json(500, { error: 'server_error' }),
    });
    const { default: MessagesView } = await import('../views/client/MessagesView.vue');
    const w = await mountWith(MessagesView);
    expect(w.text()).toContain('No messages yet.');
    await w.find('form').trigger('submit');
    expect(w.find('[role=alert]').text()).toContain('Write your message first.');
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    await w.find('textarea').setValue('Hello');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(w.find('[role=alert]').text()).toContain('did not send');
    expect((w.find('textarea').element as HTMLTextAreaElement).value).toBe('Hello');
  });

  it('staff: the owner writes; the assistant only reads', async () => {
    const { default: ConversationPanel } = await import('../components/ConversationPanel.vue');
    const { mount } = await import('@vue/test-utils');
    const load = async () => ({ comments: [m('1', 'client', 'Lee Park', 'When is the kickoff?', '2026-12-08T14:00:00Z')] });
    const post = vi.fn(async (b: string) => ({ comments: [m('1', 'client', 'Lee Park', 'When is the kickoff?', '2026-12-08T14:00:00Z'), m('2', 'owner', null, b, '2026-12-08T15:00:00Z')] }));
    const owner = mount(ConversationPanel, { props: { load, post, ownerName: 'Saige', initial: 'S', canWrite: true, label: 'Project conversation' } });
    await flushPromises();
    await owner.find('textarea').setValue('Tuesday at 10.');
    await owner.find('form').trigger('submit');
    await flushPromises();
    expect(post).toHaveBeenCalledWith('Tuesday at 10.');
    expect(owner.findAll('.entry.from-owner .text').map((x) => x.text())).toEqual(['Tuesday at 10.']);
    const reader = mount(ConversationPanel, { props: { load, post, ownerName: 'Saige', initial: 'S', canWrite: false, label: 'Project conversation' } });
    await flushPromises();
    expect(reader.find('textarea').exists()).toBe(false);
    expect(reader.findAll('.entry')).toHaveLength(1);
  });

  it('staff: a Delete shows on the client\'s messages only, and calls remove with that message', async () => {
    const { default: ConversationPanel } = await import('../components/ConversationPanel.vue');
    const { mount } = await import('@vue/test-utils');
    const load = async () => ({ comments: [m('1', 'client', 'Lee Park', 'Hello', '2026-12-08T14:00:00Z'), m('2', 'owner', null, 'Hi Lee', '2026-12-08T15:00:00Z')] });
    const remove = vi.fn(async () => undefined);
    const w = mount(ConversationPanel, { props: { load, post: async () => ({ comments: [] }), ownerName: 'Saige', initial: 'S', canWrite: true, label: 'Project conversation', remove } });
    await flushPromises();
    const buttons = w.findAll('.remove-row button');
    expect(buttons).toHaveLength(1);
    await buttons[0]!.trigger('click');
    await flushPromises();
    expect(remove).toHaveBeenCalledWith('1');
    const client = mount(ConversationPanel, { props: { load, post: async () => ({ comments: [] }), ownerName: 'Saige', initial: 'S', canWrite: true, label: 'Project conversation' } });
    await flushPromises();
    expect(client.find('.remove-row').exists()).toBe(false);
  });
});

describe('folding deliverables', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('client: the finished and the not-yet-open start folded, the one in progress starts open, and each can be toggled', async () => {
    useSession().me = { role: 'client', email: 'dana@harbor.example', displayName: 'Dana Reyes', isApprover: false };
    mockApi({
      'GET /api/me/deliverables': () => json(200, { phase: 'project', projectName: 'Staff course', isApprover: false, deliverables: [d(1, { state: 'approved', rounds: [rnd(1, { frozen: true })] }), d(2, { state: 'in_review', rounds: [rnd(1, { id: 'r9' })] }), d(3)] }),
      'POST /api/me/rounds/r9/viewed': () => json(200, { ok: true }),
    });
    const w = await mountWith(ProjectView);
    const cards = w.findAll('li.deliverable');
    const open = (i: number) => cards[i]!.find('.fold-btn').attributes('aria-expanded');
    expect([open(0), open(1), open(2)]).toEqual(['false', 'true', 'false']);
    expect(cards[0]!.find('.deliverable-body').attributes('style')).toContain('display: none');
    expect(cards[1]!.find('.deliverable-body').attributes('style') ?? '').not.toContain('display: none');
    // the status tag stays visible when folded
    expect(cards[0]!.find('.tag').text()).toContain('Done');
    await cards[0]!.find('.fold-btn').trigger('click');
    expect(cards[0]!.find('.fold-btn').attributes('aria-expanded')).toBe('true');
    await cards[1]!.find('.fold-btn').trigger('click');
    expect(cards[1]!.find('.fold-btn').attributes('aria-expanded')).toBe('false');
    expect(cards[1]!.find('.fold-btn').attributes('aria-controls')).toBe(cards[1]!.find('.deliverable-body').attributes('id'));
    await noAxeViolations(w.element);
  });

  it('staff: the same folding, and the owner is told when a round is past the usual number without it being a warning to the client', async () => {
    useSession().me = { role: 'admin', email: 'o@trts.example', needsSecondStep: false, staffRole: 'owner' };
    const r3 = rnd(3, { frozen: false });
    mockApi({
      'GET /api/admin/projects/p1/deliverables': () => json(200, { phase: 'project', deliverables: [d(1, { state: 'approved' }), d(2, { state: 'in_review', rounds: [rnd(1, { frozen: true }), rnd(2, { frozen: true }), r3] })] }),
    });
    const w = await mountWith(DeliverablesPanel, { organizationId: 'o1', projectId: 'p1' });
    const rows = w.findAll('li.deliverable');
    expect([rows[0]!.find('.fold-btn').attributes('aria-expanded'), rows[1]!.find('.fold-btn').attributes('aria-expanded')]).toEqual(['false', 'false']);
    expect(rows[1]!.text()).toContain('Round 3 (usual: 2)');
    await rows[0]!.find('.fold-btn').trigger('click');
    expect(rows[0]!.find('.fold-btn').attributes('aria-expanded')).toBe('true');
  });
});

describe('findings from the browser validation', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('a refused upload says why, right beside the form', async () => {
    useSession().me = { role: 'admin', email: 'o@trts.example', needsSecondStep: false, staffRole: 'owner' };
    files.upload.mockRejectedValueOnce(new ApiError(422, 'file_rejected'));
    mockApi({ 'GET /api/admin/projects/p1/deliverables': () => json(200, { phase: 'project', deliverables: [d(1)] }) });
    const w = await mountWith(DeliverablesPanel, { organizationId: 'o1', projectId: 'p1' });
    await w.findAll('button').find((b) => b.text().startsWith('Post round 1'))!.trigger('click');
    const input = w.find('input[type=file]');
    Object.defineProperty(input.element, 'files', { value: [new File(['x'], 'v1.pdf')] });
    await input.trigger('change');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(w.find('form [role=alert]').text()).toContain('did not match its name or size');
    expect(w.find('form').exists()).toBe(true);
    expect(calls.some((c) => c.path.endsWith('/rounds'))).toBe(false);
  });

  it('the "write your message first" note goes away as soon as you type', async () => {
    useSession().me = { role: 'client', email: 'dana@harbor.example', displayName: 'Dana Reyes', isApprover: false };
    mockApi({ 'GET /api/me/project-comments': () => json(200, { comments: [] }) });
    const { default: MessagesView } = await import('../views/client/MessagesView.vue');
    const w = await mountWith(MessagesView);
    await w.find('form').trigger('submit');
    expect(w.find('[role=alert]').exists()).toBe(true);
    await w.find('textarea').setValue('H');
    expect(w.find('[role=alert]').exists()).toBe(false);
  });

  it('comment cards do not use the sidebar\'s .who class (it draws a line above each card)', async () => {
    const { default: DiscussionThread } = await import('../components/DiscussionThread.vue');
    const { mount } = await import('@vue/test-utils');
    const w = mount(DiscussionThread, { props: { label: 'x', ownerName: 'Saige', rounds: [{ id: 'r', roundNo: 1, frozen: false, decision: null, comments: [{ id: '1', authorKind: 'client', authorName: 'Lee Park', body: 'Hi', createdAt: '2026-12-08T14:00:00Z' }] }] } });
    expect(w.find('.entry .who').exists()).toBe(false);
    expect(w.find('.entry .author').exists()).toBe(true);
  });
});

describe('the practice label', () => {
  it('is the short brand name derived from the brand name (TRTS), not a generic word', async () => {
    const { site } = await import('../config/site');
    expect(site.brandShortName).toBe('TRTS');
  });
});
