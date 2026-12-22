import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import AddClientView from '../views/admin/AddClientView.vue';
import ClientList from '../components/ClientList.vue';
import ClientView from '../views/admin/ClientView.vue';
import StepListEditor from '../components/StepListEditor.vue';
import { useSession } from '../stores/session';
import type { ClientPage, StepItem } from '../lib/adminApi';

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
function makeRouter() {
  const Empty = { template: '<div />' };
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin', name: 'admin', component: Empty },
      { path: '/admin/clients/new', name: 'organization-new', component: Empty },
      { path: '/admin/contacts', name: 'organizations', component: Empty },
      { path: '/admin/clients/:id', name: 'organization-project', component: Empty },
      { path: '/admin/records/:id', name: 'organization', component: Empty },
      { path: '/admin/preview-client', name: 'admin-preview-client', component: Empty },
      { path: '/admin/steps', name: 'admin-steps', component: Empty },
    ],
  });
}
beforeEach(() => {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'o@trts.example', needsSecondStep: false, staffRole: 'owner' };
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

const client = (id: string, name: string) => ({ id, name, status: 'active', peopleLimit: 3, peopleActive: 1, notInvited: 0, projectId: null, projectName: null, phase: null, lastClientSignIn: null, codesThisMonth: 0, signInsThisMonth: 0, openSteps: 0, overdueSteps: 0, waitingOn: null, lastActivityAt: null, createdAt: '2026-11-12T15:00:00Z', archivedAt: null });
const late = (organizationId: string, targetId: string) => ({ kind: 'step', targetId, organizationId, organizationName: 'x', title: 'Sign it', dueOn: '2026-12-01', businessDaysOverdue: 4 });

describe('late items in the Clients view', () => {
  const list = [client('o1', 'Harbor Health'), client('o2', 'Pine Camp'), client('o3', 'Lake School')];
  const overdue = { items: [late('o2', 'a'), late('o2', 'b'), late('o3', 'c')] };

  it('shows the late count per client in words, and none for a client with nothing late', async () => {
    mockApi({ 'GET /api/admin/projects': () => json(200, { clients: list }), 'GET /api/admin/overdue': () => json(200, overdue) });
    const w = mount(ClientList, { global: { plugins: [makeRouter()] } });
    await flushPromises();
    const rows = w.findAll('.client-row');
    expect(rows[0]!.text()).toContain('Late items: 2');
    expect(rows[1]!.text()).toContain('Late items: 1');
    expect(rows[2]!.text()).not.toContain('Late items');
  });

  it('puts clients with late items first by default, most late first, keeping the list order for ties', async () => {
    const four = [...list, client('o4', 'Bay Food Bank')];
    mockApi({ 'GET /api/admin/projects': () => json(200, { clients: four }), 'GET /api/admin/overdue': () => json(200, { items: [late('o4', 'x'), ...overdue.items] }) });
    const w = mount(ClientList, { global: { plugins: [makeRouter()] } });
    await flushPromises();
    const names = () => w.findAll('.client-row .name-link').map((a) => a.text());
    expect(names()).toEqual(['Pine Camp', 'Lake School', 'Bay Food Bank', 'Harbor Health']);
    await w.findAll('thead .th-sort').find((b) => b.text().startsWith('Client'))!.trigger('click');
    await flushPromises();
    expect(names()).toEqual(['Bay Food Bank', 'Harbor Health', 'Lake School', 'Pine Camp']);
  });

  it('keeps the list order when no client is late', async () => {
    mockApi({ 'GET /api/admin/projects': () => json(200, { clients: list }), 'GET /api/admin/overdue': () => json(200, { items: [] }) });
    const w = mount(ClientList, { global: { plugins: [makeRouter()] } });
    await flushPromises();
    expect(w.findAll('.client-row .name-link').map((a) => a.text())).toEqual(['Harbor Health', 'Pine Camp', 'Lake School']);
  });

  it('can show only the clients with late items, and sort the most late first (keeping the list order for ties)', async () => {
    mockApi({ 'GET /api/admin/projects': () => json(200, { clients: list }), 'GET /api/admin/overdue': () => json(200, overdue) });
    const w = mount(ClientList, { global: { plugins: [makeRouter()] } });
    await flushPromises();
    expect(w.findAll('.client-row .name-link').map((a) => a.text())).toEqual(['Pine Camp', 'Lake School', 'Harbor Health']);
    await w.findAll('button').find((b) => b.text() === 'Late items')!.trigger('click');
    await flushPromises();
    expect(w.findAll('.client-row .name-link').map((a) => a.text())).toEqual(['Pine Camp', 'Lake School']);
  });

  it('says so when no client is late, and still lists clients when the overdue list cannot be read', async () => {
    mockApi({ 'GET /api/admin/projects': () => json(200, { clients: list }), 'GET /api/admin/overdue': () => json(200, { items: [] }) });
    const w = mount(ClientList, { global: { plugins: [makeRouter()] } });
    await flushPromises();
    await w.findAll('button').find((b) => b.text() === 'Late items')!.trigger('click');
    await flushPromises();
    expect(w.text()).toContain('No client has late items right now.');
    const w2 = mount(ClientList, { global: { plugins: [makeRouter()] } });
    mockApi({ 'GET /api/admin/projects': () => json(200, { clients: list }) });
    await flushPromises();
    expect(w2.text()).toContain('Harbor Health');
  });
});

const step = (id: string, state: string, status = 'open') => ({ id, type: 'external_link', forWhom: 'client_team', title: `Step ${id}`, body: '', link: null, linkSlot: null, sortOrder: 1, dueAt: null, status, state, completedAt: null, completedByName: null, completedByOwner: false, signingProvider: null, linkSentAt: null, clientOpenedAt: null, unlocksAfterStepId: null, items: [] });
const pageWith = (steps: unknown[]): ClientPage => ({
  organization: { id: 'org-1', name: 'Harbor Health', status: 'active', peopleLimit: 3, createdAt: '2026-11-01T12:00:00Z' },
  projects: [{ id: 'proj-1', name: 'Course', phase: 'onboarding', approverPersonId: 'p1', includedRounds: 2, steps }] as ClientPage['projects'],
  people: [{ id: 'p1', email: 'dana@harbor.example', displayName: 'Dana', active: true, invitedAt: '2026-11-10T12:00:00Z', lastInvitedAt: null, inviteCount: 1, lastSignInAt: null, codesThisMonth: 0, codesLastMonth: 0, signInsThisMonth: 0, signInsLastMonth: 0 }],
  notes: [],
  activity: [],
});
const req = (id: string, awaitingApprover: boolean) => ({ id, deliverableId: null, deliverableTitle: null, body: 'x', status: 'change_request', crNumber: 1, crLabel: 'CR-1', impactNote: 'n', awaitingApprover, approvedAt: null, approvedByName: null, submittedByName: null, createdAt: '2026-12-01T00:00:00Z', attachments: [], comments: [] });

async function mountClient() {
  const router = makeRouter();
  await router.push('/admin/clients/org-1');
  await router.isReady();
  return mount(ClientView, { props: { id: 'org-1' }, global: { plugins: [router] }, attachTo: document.body });
}

describe('"what needs you" counts on the client page tabs', () => {
  it('shows a count in words beside Overview and Requirements only when above zero', async () => {
    mockApi({
      'GET /api/admin/organizations/org-1/project': () => json(200, pageWith([step('1', 'waiting_on_owner'), step('2', 'waiting_on_owner'), step('3', 'in_progress'), step('4', 'done', 'done')])),
      'GET /api/admin/requirements?organizationId=org-1': () => json(200, { requirements: [req('r1', true), req('r2', false)] }),
    });
    const w = await mountClient();
    await flushPromises();
    const tabs = w.findAll('.section-link').map((t) => t.text());
    expect(tabs.some((t) => t.startsWith('Overview'))).toBe(true);
    expect(tabs).toContain('People');
    const counts = w.findAll('.section-link .section-count');
    expect(counts).toHaveLength(2);
    // the number is what you see; the words are what a screen reader (and anyone who cannot see colour) gets
    expect(counts.map((c) => c.find('[aria-hidden]').text())).toEqual(['2', '1']);
    expect(counts.map((c) => c.find('.sr-only').text())).toEqual(['2 steps waiting on you', '1 waiting for the approver']);
  });

  it('shows no count when nothing is waiting, or when the requirements cannot be read', async () => {
    mockApi({ 'GET /api/admin/organizations/org-1/project': () => json(200, pageWith([step('1', 'in_progress'), step('2', 'done', 'done')])) });
    const w = await mountClient();
    await flushPromises();
    expect(w.findAll('.section-count')).toHaveLength(0);
    expect(w.findAll('.section-link').map((t) => t.text())).toContain('Overview');
  });
});

describe('reminder switch and the optional intake form step', () => {
  const base: StepItem = { type: 'acknowledge', forWhom: 'client_team', title: 'Review it', body: '', link: null, linkSlot: null };
  it('the step editor shows the reminder switch (2 days when not set), changes it, and can turn it Off', async () => {
    const w = mount(StepListEditor, { props: { modelValue: [base], idPrefix: 's', template: true } });
    const sel = w.get('#s-reminder-0');
    expect((sel.element as HTMLSelectElement).value).toBe('2');
    await sel.setValue('5');
    expect(w.emitted('update:modelValue')!.at(-1)![0]).toMatchObject([{ reminderDaysBefore: 5 }]);
    await sel.setValue('off');
    expect(w.emitted('update:modelValue')!.at(-1)![0]).toMatchObject([{ reminderDaysBefore: null }]);
    const w2 = mount(StepListEditor, { props: { modelValue: [{ ...base, reminderDaysBefore: null }], idPrefix: 's', template: true } });
    expect((w2.get('#s-reminder-0').element as HTMLSelectElement).value).toBe('off');
  });
  it('each step is one title row with an Edit button, and the reminder hint is said once', async () => {
    const w = mount(StepListEditor, { props: { modelValue: [base, { ...base, title: 'Second' }], idPrefix: 's' }, attachTo: document.body });
    expect(w.findAll('.hint').filter((h) => h.text().startsWith('Reminder emails')).length).toBe(1);
    expect(w.text().match(/Only used when this step has a due date/g)).toBeNull();
    const edit = w.findAll('button').find((b) => b.text().startsWith('Edit'))!;
    expect(edit.classes()).toEqual(expect.arrayContaining(['secondary', 'icon-only']));
    expect(w.get('#s-body-0').isVisible()).toBe(false);
    await edit.trigger('click');
    expect(w.get('#s-body-0').isVisible()).toBe(true);
    expect(w.get('#s-body-1').isVisible()).toBe(false);
  });
  it('the default list can mark a step off by default; the wizard list does not offer that box', async () => {
    const w = mount(StepListEditor, { props: { modelValue: [base], idPrefix: 's', template: true } });
    await w.get('#s-off-0').setValue(true);
    expect(w.emitted('update:modelValue')!.at(-1)![0]).toMatchObject([{ startsOff: true }]);
    const plain = mount(StepListEditor, { props: { modelValue: [base], idPrefix: 's' } });
    expect(plain.find('#s-off-0').exists()).toBe(false);
  });

  const intake: StepItem = { type: 'external_link', forWhom: 'client_team', title: 'Intake form (optional)', body: '', link: null, linkSlot: null, reminderDaysBefore: null, startsOff: true };
  const template = { id: 't1', name: 'Default', stage: 'onboarding', updatedAt: '2026-11-12T15:00:00Z', items: [{ ...base, reminderDaysBefore: 2, startsOff: false }, intake] };
  const next = async (w: ReturnType<typeof mount>) => {
    await w.get('form').trigger('submit');
    await flushPromises();
  };
  async function toStepsSection(w: ReturnType<typeof mount>) {
    await w.get('#client-name').setValue('Harbor');
    await next(w);
    await w.get('#project-name').setValue('P');
    await next(w);
    await w.get('#contact-name-0').setValue('Dana');
    await w.get('#contact-email-0').setValue('dana@harbor.example');
    await next(w);
    await next(w);
  }
  it('the wizard leaves the intake form out, and adds it with its Tally link and reminder Off when ticked', async () => {
    mockApi({
      'GET /api/admin/templates/default': () => json(200, template),
      'POST /api/admin/projects': () => json(201, { organizationId: 'o', projectId: 'p', status: 'draft', invitations: [] }),
    });
    const w = mount(AddClientView, { global: { plugins: [makeRouter()] }, attachTo: document.body });
    await flushPromises();
    await toStepsSection(w);
    expect(w.text()).toContain('Step 1: Review it');
    expect(w.text()).not.toContain('Step 2');
    expect(w.text()).toContain('Optional steps, off unless you tick them');
    await w.get('#wizard-step-optional-0').setValue(true);
    expect(w.text()).toContain('Step 2: Intake form (optional)');
    await w.get('#wizard-step-link-1').setValue('https://tally.so/r/abc123');
    await next(w);
    await w.findAll('button').find((b) => b.text() === 'Save draft')!.trigger('click');
    await flushPromises();
    const post = calls.find((c) => c.method === 'POST')!;
    expect(post.body.steps).toHaveLength(2);
    expect(post.body.steps[1]).toMatchObject({ type: 'external_link', title: 'Intake form (optional)', link: 'https://tally.so/r/abc123', reminderDaysBefore: null });
  });
  it('without ticking, the client starts with the standard steps only', async () => {
    mockApi({
      'GET /api/admin/templates/default': () => json(200, template),
      'POST /api/admin/projects': () => json(201, { organizationId: 'o', projectId: 'p', status: 'draft', invitations: [] }),
    });
    const w = mount(AddClientView, { global: { plugins: [makeRouter()] }, attachTo: document.body });
    await flushPromises();
    await toStepsSection(w);
    await next(w);
    await w.findAll('button').find((b) => b.text() === 'Save draft')!.trigger('click');
    await flushPromises();
    const post = calls.find((c) => c.method === 'POST')!;
    expect(post.body.steps.map((s: any) => s.title)).toEqual(['Review it']);
  });
});
