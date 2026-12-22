import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import AddClientView from '../views/admin/AddClientView.vue';
import { useSession } from '../stores/session';
import ClientView from '../views/admin/ClientView.vue';
import ClientList from '../components/ClientList.vue';
import type { ClientPage, StepItem } from '../lib/adminApi';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

const defaultSteps: StepItem[] = [
  { type: 'info', forWhom: 'client_team', title: 'Welcome', body: 'Hi', link: null, linkSlot: null, reminderDaysBefore: 2, startsOff: false },
  { type: 'external_link', forWhom: 'client_team', title: 'Sign the agreement', body: '', link: null, linkSlot: 'agreement', reminderDaysBefore: 2, startsOff: false },
  { type: 'external_link', forWhom: 'client_team', title: 'Book your kickoff', body: '', link: null, linkSlot: 'kickoff', reminderDaysBefore: 2, startsOff: false },
];
const template = { id: 't1', name: 'Default onboarding', stage: 'onboarding', items: defaultSteps, updatedAt: '2026-11-12T15:00:00Z' };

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
      { path: '/admin/clients/:id', name: 'organization-project', component: Empty },
      { path: '/admin/records/:id', name: 'organization', component: Empty },
      { path: '/admin/preview-client', name: 'admin-preview-client', component: Empty },
      { path: '/admin/steps', name: 'admin-steps', component: Empty },
      { path: '/admin/contacts', name: 'organizations', component: Empty },
      { path: '/admin/organizations/:id/start-project', name: 'organization-start-project', component: Empty },
    ],
  });
}

const mountWith = (component: any, props: Record<string, unknown> = {}) =>
  mount(component, { props, global: { plugins: [makeRouter()] }, attachTo: document.body });

/** The client page opens on one tab at a time (?tab=). Mount it on the tab a test needs. */
async function mountClientTab(tab: string, id = 'org-1') {
  const router = makeRouter();
  await router.push(`/admin/clients/${id}${tab === 'overview' ? '' : `?tab=${tab}`}`);
  await router.isReady();
  return mount(ClientView, { props: { id }, global: { plugins: [router] }, attachTo: document.body });
}

beforeEach(() => {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'o@trts.example', needsSecondStep: false, staffRole: 'owner' };
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

const next = async (w: ReturnType<typeof mount>) => {
  await w.get('form').trigger('submit');
  await flushPromises();
};

describe('Add client wizard', () => {
  it('walks through each section and sends the invitations', async () => {
    mockApi({
      'GET /api/admin/templates/default': () => json(200, template),
      'POST /api/admin/projects': () =>
        json(201, {
          organizationId: 'org-1',
          projectId: 'proj-1',
          status: 'active',
          invitations: [
            { personId: 'a', result: 'sent' },
            { personId: 'b', result: 'sent' },
          ],
        }),
    });
    const w = mountWith(AddClientView);
    await flushPromises();

    await w.get('#client-name').setValue('Harbor Health');
    await next(w);
    await w.get('#project-name').setValue('Onboarding course');
    await next(w);
    await w.get('#contact-name-0').setValue('Dana Reyes');
    await w.get('#contact-email-0').setValue('Dana@Harbor.example');
    await w.findAll('button').find((b) => b.text() === 'Add contact')!.trigger('click');
    await w.get('#contact-name-1').setValue('Lee Park');
    await w.get('#contact-email-1').setValue('lee@harbor.example');
    await w.findAll('input[name="approver"]')[1]!.setValue();
    await next(w);
    expect(w.find('#link-agreement').exists()).toBe(true);
    expect(w.find('#link-deposit_invoice').exists()).toBe(false); // no step uses it
    await w.get('#link-agreement').setValue('https://app.pandadoc.com/s/abc');
    await next(w);
    expect(w.text()).toContain('Step 1: Welcome');
    await next(w);
    expect(w.text()).toContain('Lee Park, lee@harbor.example (named approver)');
    expect(w.text()).toContain('Link: https://app.pandadoc.com/s/abc');

    await w.findAll('button').find((b) => b.text() === 'Send invitations')!.trigger('click');
    await flushPromises();
    const post = calls.find((c) => c.method === 'POST')!;
    expect(post.body).toMatchObject({
      organization: { name: 'Harbor Health', peopleLimit: 3 },
      project: { name: 'Onboarding course' },
      contacts: [
        { displayName: 'Dana Reyes', email: 'dana@harbor.example' },
        { displayName: 'Lee Park', email: 'lee@harbor.example' },
      ],
      approverIndex: 1,
      links: { agreement: 'https://app.pandadoc.com/s/abc' },
      send: true,
    });
    expect(post.body.steps).toHaveLength(3);
    expect(w.text()).toContain('Invitations sent to all 2 people.');
  });

  it('stops on a missing name and explains it, without saving anything', async () => {
    mockApi({ 'GET /api/admin/templates/default': () => json(200, template) });
    const w = mountWith(AddClientView);
    await flushPromises();
    await next(w);
    expect(w.get('[role="alert"]').text()).toBe('Please enter the client name.');
    expect(w.find('#client-name').exists()).toBe(true);
    expect(calls.filter((c) => c.method === 'POST')).toEqual([]);
  });

  it('refuses more contacts than the people limit and an http link', async () => {
    mockApi({ 'GET /api/admin/templates/default': () => json(200, template) });
    const w = mountWith(AddClientView);
    await flushPromises();
    await w.get('#client-name').setValue('Small Co');
    await w.get('#people-limit').setValue(1);
    await next(w);
    await w.get('#project-name').setValue('P');
    await next(w);
    expect(w.findAll('button').find((b) => b.text() === 'Add contact')!.attributes('disabled')).toBeDefined();
    await w.get('#contact-name-0').setValue('Ola');
    await w.get('#contact-email-0').setValue('ola@small.example');
    await next(w);
    await w.get('#link-agreement').setValue('http://not-secure.example');
    await next(w);
    expect(w.get('[role="alert"]').text()).toContain('must start with https://');
  });

  it('says plainly when the draft was saved but email is not set up', async () => {
    mockApi({
      'GET /api/admin/templates/default': () => json(200, template),
      'POST /api/admin/projects': () =>
        json(201, { organizationId: 'org-1', projectId: 'proj-1', status: 'draft', invitationError: 'email_not_configured' }),
    });
    const w = mountWith(AddClientView);
    await flushPromises();
    await w.get('#client-name').setValue('Harbor');
    await next(w);
    await w.get('#project-name').setValue('P');
    await next(w);
    await w.get('#contact-name-0').setValue('Dana');
    await w.get('#contact-email-0').setValue('dana@harbor.example');
    await next(w);
    await next(w);
    await next(w);
    await w.findAll('button').find((b) => b.text() === 'Send invitations')!.trigger('click');
    await flushPromises();
    expect(w.text()).toContain('Saved as a draft. Email is not set up yet');
  });

  it('shows the API refusal for an email already in use', async () => {
    mockApi({
      'GET /api/admin/templates/default': () => json(200, template),
      'POST /api/admin/projects': () => json(409, { error: 'email_in_use' }),
    });
    const w = mountWith(AddClientView);
    await flushPromises();
    await w.get('#client-name').setValue('Harbor');
    await next(w);
    await w.get('#project-name').setValue('P');
    await next(w);
    await w.get('#contact-name-0').setValue('Dana');
    await w.get('#contact-email-0').setValue('dana@harbor.example');
    await next(w);
    await next(w);
    await next(w);
    await w.findAll('button').find((b) => b.text() === 'Save draft')!.trigger('click');
    await flushPromises();
    expect(w.get('[role="alert"]').text()).toContain('already belongs to someone in the portal');

    // The problem links straight back to People, keeping the message and the entries.
    await w.findAll('button').find((b) => b.text() === 'Go to 3. People')!.trigger('click');
    expect((w.get('#contact-email-0').element as HTMLInputElement).value).toBe('dana@harbor.example');
    expect(w.get('[role="alert"]').text()).toContain('already belongs to someone in the portal');
  });

  it('shows "Step n of 6" as a line, lists the sections, and links only the ones already done', async () => {
    mockApi({ 'GET /api/admin/templates/default': () => json(200, template) });
    const w = mountWith(AddClientView);
    await flushPromises();
    expect(w.get('h2').text()).toBe('Step 1 of 6: Client');
    // Future sections are plain text, not links.
    expect(w.findAll('.wizard-progress button')).toHaveLength(0);
    expect(w.findAll('.wizard-progress li')).toHaveLength(6);
    expect(w.get('.wizard-progress [aria-current="step"]').text()).toBe('1. Client');

    // Next stops on the problem and keeps the section.
    await next(w);
    expect(w.find('#client-name').exists()).toBe(true);
    expect(w.get('[role="alert"]').text()).toContain('Please enter the client name.');

    await w.get('#client-name').setValue('Harbor');
    await next(w);
    await w.get('#project-name').setValue('P');
    await next(w);
    await w.get('#contact-name-0').setValue('Dana');
    await w.get('#contact-email-0').setValue('dana@harbor.example');
    await next(w);
    await next(w);
    await next(w);
    expect(w.get('h2').text()).toBe('Step 6 of 6: Review and send');
    const sectionLink = (label: string) => w.findAll('.wizard-progress button').find((b) => b.text() === label)!;
    expect(w.findAll('.wizard-progress button')).toHaveLength(5);

    // Going back is one click, and nothing typed is lost.
    await sectionLink('1. Client').trigger('click');
    await flushPromises();
    expect((w.get('#client-name').element as HTMLInputElement).value).toBe('Harbor');
    expect(w.find('.wizard-progress [aria-current="step"] button').exists()).toBe(false);
    expect(w.findAll('.wizard-progress button')).toHaveLength(0);
  });
});

const page: ClientPage = {
  organization: { id: 'org-1', name: 'Harbor Health', status: 'active', peopleLimit: 3, createdAt: '2026-11-01T12:00:00Z' },
  projects: [
    {
      id: 'proj-1',
      name: 'Onboarding course',
      phase: 'onboarding',
      approverPersonId: 'p1',
      includedRounds: 2,
      steps: [
        { id: 's1', type: 'info', forWhom: 'client_team', title: 'Welcome', body: '', link: null, linkSlot: null, sortOrder: 1, dueAt: null, status: 'done', state: 'done', completedAt: null, completedByName: null, completedByOwner: false, signingProvider: null, linkSentAt: null, clientOpenedAt: null, unlocksAfterStepId: null, items: [] },
      ],
    },
  ],
  people: [
    { id: 'p1', email: 'dana@harbor.example', displayName: 'Dana', active: true, invitedAt: '2026-11-10T12:00:00Z', lastInvitedAt: '2026-11-10T12:00:00Z', inviteCount: 1, lastSignInAt: '2026-11-11T15:00:00Z', codesThisMonth: 2, codesLastMonth: 0, signInsThisMonth: 2, signInsLastMonth: 1 },
    { id: 'p2', email: 'lee@harbor.example', displayName: 'Lee', active: true, invitedAt: null, lastInvitedAt: null, inviteCount: 0, lastSignInAt: null, codesThisMonth: 0, codesLastMonth: 0, signInsThisMonth: 0, signInsLastMonth: 0 },
  ],
  notes: [{ id: 'n1', body: 'Prefers Tuesday calls', createdAt: '2026-11-11T12:00:00Z', updatedAt: '2026-11-11T12:00:00Z' }],
  activity: [{ event: 'invitation_sent', targetType: 'person', targetId: 'p1', details: {}, at: '2026-11-10T12:00:00Z' }],
};

describe('client page', () => {
  it('shows people with sign-in counts, the approver, notes and activity', async () => {
    mockApi({ 'GET /api/admin/organizations/org-1/project': () => json(200, page) });
    const w = await mountClientTab('overview');
    await flushPromises();
    // The name is in the shared record header (RecordShell); this tab links back to Sales.
    expect(w.text()).toContain('Sales tab');
    expect(w.text()).toContain('1 person has not been invited yet');
    expect(w.text()).toContain('Prefers Tuesday calls');
    expect(w.text()).toContain('Invitation sent: Dana');
    // Five tabs; the steps and the project work sit on the Overview, People are on their own tab.
    expect(w.findAll('.section-link').map((a) => a.text())).toEqual(['Overview', 'People', 'Messages', 'Requirements', 'Files and invoices']);
    expect(w.text()).not.toContain('Named approver');
    const s = await mountClientTab('people');
    await flushPromises();
    expect(s.text()).toContain('People 2 of 3');
    expect(s.text()).toContain('Named approver');
    expect(s.text()).toContain('2 / 1');
  });

  it('the overview opens with the next step and what it waits on, and the Sales pointer is a small hint below', async () => {
    const open = { ...page.projects[0]!.steps[0]!, id: 's2', title: 'Sign the agreement', type: 'external_link' as const, forWhom: 'client_team' as const, status: 'open' as const, state: 'not_started' as const };
    mockApi({ 'GET /api/admin/organizations/org-1/project': () => json(200, { ...page, projects: [{ ...page.projects[0]!, steps: [...page.projects[0]!.steps, open] }] }) });
    const w = await mountClientTab('overview');
    await flushPromises();
    const card = w.get('.next-step');
    expect(card.get('h2').text()).toBe('Next step');
    expect(card.text()).toContain('Sign the agreement');
    expect(card.text()).toContain('Waiting on the client');
    expect(w.get('.tab-pointer').classes()).toContain('hint');
    mockApi({ 'GET /api/admin/organizations/org-1/project': () => json(200, page) });
    const quiet = await mountClientTab('overview');
    await flushPromises();
    expect(quiet.get('.next-step').text()).toContain('Nothing is waiting');
  });

  it('the assistant sees the portal tab read-only, with no change controls', async () => {
    useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' };
    mockApi({ 'GET /api/admin/organizations/org-1/project': () => json(200, page) });
    const w = await mountClientTab('overview');
    await flushPromises();
    expect(w.text()).toContain('Read-only access');
    expect(w.text()).toContain('Prefers Tuesday calls');
    const set = await mountClientTab('people');
    await flushPromises();
    const labels = [...w.findAll('button'), ...set.findAll('button')].map((b) => b.text());
    for (const gone of ['Rename client', 'Add person', 'Save note', 'Send invitations', 'Archive client', 'Change approver', 'Change limit']) {
      expect(labels).not.toContain(gone);
    }
    expect(labels.some((l) => l.startsWith('Remove access'))).toBe(false);
  });

  it('edits a person from the Client portal tab; the sign-in email is locked; Remove access is red', async () => {
    const crm = {
      organization: { id: 'org-1', name: 'Harbor Health', lifecycle: 'client', source: null, origin: null, tags: [], createdAt: '2026-11-01T12:00:00Z', archivedAt: null, possibleDuplicateOf: null, possibleDuplicateName: null },
      contacts: [{ id: 'c1', name: 'Dana', email: 'dana@harbor.example', title: 'Director', phone: null, isMain: true, portalAccess: false }],
      deals: [], timeline: [], portal: null, portalActivity: [],
    };
    mockApi({
      'GET /api/admin/organizations/org-1/project': () => json(200, page),
      'GET /api/admin/organizations/org-1': () => json(200, crm),
      'POST /api/admin/organizations/org-1/portal-people/p2': () => json(200, { ok: true }),
    });
    const w = await mountClientTab('people');
    await flushPromises();
    expect(w.text()).toContain('Main contact');
    expect(w.findAll('button').find((b) => b.text() === 'Remove access for Lee')!.classes()).toContain('danger');
    await w.findAll('button').find((b) => b.text().startsWith('Edit') && b.text().endsWith('Lee'))!.trigger('click');
    expect((w.get('#pe-email').element as HTMLInputElement).readOnly).toBe(true);
    await w.get('#pe-title').setValue('Coordinator');
    await w.get('#portal-person-form input[type="checkbox"]').setValue(true);
    await w.get('#portal-person-form').trigger('submit');
    await flushPromises();
    expect(calls.find((c) => c.method === 'POST')).toMatchObject({
      path: '/api/admin/organizations/org-1/portal-people/p2',
      body: { name: 'Lee', title: 'Coordinator', phone: '', isMain: true },
    });
    expect(w.text()).toContain('Lee saved.');
  });

  it('asks for the authenticator code before removing a person, and explains a wrong code', async () => {
    mockApi({
      'GET /api/admin/organizations/org-1/project': () => json(200, page),
      'POST /api/admin/people/p2/remove': (body) =>
        body.totpCode === '123456' ? json(200, { ok: true, signedOut: true }) : json(401, { error: 'authenticator_code_wrong' }),
    });
    const w = await mountClientTab('people');
    await flushPromises();
    await w.findAll('button').find((b) => b.text() === 'Remove access for Lee')!.trigger('click');
    expect(w.text()).toContain('Remove access for Lee?');
    expect(calls.some((c) => c.path.endsWith('/remove'))).toBe(false);

    const box = w.get('.confirm input');
    await box.setValue('000000');
    await w.get('.confirm').trigger('submit');
    await flushPromises();
    expect(w.get('.confirm [role="alert"]').text()).toContain('authenticator code did not work');

    await box.setValue('123456');
    await w.get('.confirm').trigger('submit');
    await flushPromises();
    expect(w.text()).toContain('Access removed.');
    expect(w.find('.confirm').exists()).toBe(false);
  });

  it('sends the invitations still waiting', async () => {
    mockApi({
      'GET /api/admin/organizations/org-1/project': () => json(200, page),
      'POST /api/admin/organizations/org-1/invitations': () => json(200, { invitations: [{ personId: 'p2', result: 'sent' }] }),
    });
    const w = await mountClientTab('overview');
    await flushPromises();
    await w.findAll('button').find((b) => b.text() === 'Send invitations')!.trigger('click');
    await flushPromises();
    expect(w.text()).toContain('Invitations sent to 1 person.');
  });
});

describe('client page tabs', () => {
  it('each tab shows only its own sections; an unknown tab or an old #steps link lands on the right one', async () => {
    mockApi({ 'GET /api/admin/organizations/org-1/project': () => json(200, page) });
    const people = await mountClientTab('people');
    await flushPromises();
    expect(people.text()).toContain('Named approver');
    expect(people.text()).not.toContain('Private notes');
    expect(people.find('.section-link[aria-current=page]').text()).toBe('People');
    const odd = await mountClientTab('nonsense');
    await flushPromises();
    expect(odd.find('.section-link[aria-current=page]').text()).toBe('Overview');
    expect(odd.text()).toContain('Private notes');
    // Settings (reminders, danger zone) sit at the bottom of the Overview, as a fold.
    expect(odd.text()).toContain('Danger zone');
    expect(odd.text()).not.toContain('Named approver');
    // Old addresses from the Getting started, Project and Settings tabs land on the Overview.
    for (const old of ['start', 'project', 'settings']) {
      const o = await mountClientTab(old);
      await flushPromises();
      expect(o.find('.section-link[aria-current=page]').text()).toBe('Overview');
    }
    const router = makeRouter();
    await router.push('/admin/clients/org-1#steps-heading');
    const old = mount(ClientView, { props: { id: 'org-1' }, global: { plugins: [router] }, attachTo: document.body });
    await flushPromises();
    expect(old.find('.section-link[aria-current=page]').text()).toBe('Overview');
  });

  it('no open project means no project tabs', async () => {
    mockApi({ 'GET /api/admin/organizations/org-1/project': () => json(200, { ...page, projects: [] }) });
    const w = await mountClientTab('overview');
    await flushPromises();
    expect(w.findAll('.section-link').map((a) => a.text())).toEqual(['Overview', 'People', 'Files and invoices']);
  });
});

describe('client page overview', () => {
  it('carries the stages and their steps, clickable, with Settings at the bottom', async () => {
    mockApi({ 'GET /api/admin/organizations/org-1/project': () => json(200, page) });
    const w = await mountClientTab('overview');
    await flushPromises();
    const heads = w.findAll('.timeline-h button');
    expect(heads.map((h) => h.text())).toEqual([expect.stringContaining('Onboarding'), expect.stringContaining('Project'), expect.stringContaining('Wrap-up')]);
    // The stage the work is in is open and holds the steps; the Project stage opens on a click.
    expect(w.find('#steps-heading').exists()).toBe(true);
    expect(w.find('#deliverables-heading').exists()).toBe(false);
    await heads[1]!.trigger('click');
    expect(w.find('#deliverables-heading').exists()).toBe(true);
    // Wrap-up is two rows (close the project, archive the client); each opens on a click and holds its button.
    await heads[2]!.trigger('click');
    const rows = w.findAll('.step-rows .step-row-head');
    expect(rows.map((r) => r.text())).toEqual([expect.stringContaining('Close the project'), expect.stringContaining('Archive the client')]);
    expect(w.text()).not.toContain('Archive client');
    await rows[1]!.trigger('click');
    expect(w.findAll('button').map((b) => b.text())).toContain('Archive client');
    // This week is a message to the client, so it lives on the Messages tab.
    expect(w.find('#weekly-heading').exists()).toBe(false);
    const msgs = await mountClientTab('messages');
    await flushPromises();
    expect(msgs.find('#weekly-heading').exists()).toBe(true);
    const order = ['#next-step-heading', '#mirror-heading', '#fold-notes', '#fold-settings'].map((q) => w.get(q).element);
    for (let i = 1; i < order.length; i++) expect(order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('client status', () => {
  it('says what stage a client is at, not just "Invited"', async () => {
    const { clientProgress } = await import('../lib/adminApi');
    const c = (status: any, signedIn: boolean, phase: any) => clientProgress({ status, signedIn, phase }).label;
    expect(c('draft', false, null)).toBe('Not invited yet');
    expect(c('active', false, 'onboarding')).toBe('Invitation pending');
    expect(c('active', true, null)).toBe('Signed in, no project yet');
    expect(c('active', true, 'onboarding')).toBe('Onboarding in progress');
    expect(c('active', true, 'project')).toBe('Project in progress');
    expect(c('active', true, 'closed')).toBe('Project closed');
    expect(c('closed', true, 'project')).toBe('Closed');
    // Every stage has its own colour class.
    const tones = [['draft', false, null], ['active', false, 'onboarding'], ['active', true, null], ['active', true, 'onboarding'], ['active', true, 'project'], ['active', true, 'closed'], ['closed', true, 'project']]
      .map(([s, i, ph]) => clientProgress({ status: s as any, signedIn: i as boolean, phase: ph as any }).tone);
    expect(new Set(tones).size).toBe(7);
  });
});

describe('client list', () => {
  it('lists clients with their status and counts', async () => {
    mockApi({
      'GET /api/admin/projects': () =>
        json(200, {
          clients: [
            { id: 'o1', name: 'Harbor Health', status: 'draft', peopleLimit: 3, peopleActive: 2, notInvited: 2, projectId: 'p', projectName: 'Course', phase: 'onboarding', lastClientSignIn: null, codesThisMonth: 0, signInsThisMonth: 0, openSteps: 7, overdueSteps: 0, waitingOn: 'client', lastActivityAt: null, createdAt: '2026-11-12T15:00:00Z', archivedAt: null },
          ],
        }),
    });
    const w = mountWith(ClientList);
    await flushPromises();
    expect(w.text()).toContain('Harbor Health');
    expect(w.text()).toContain('Not invited yet');
    expect(w.text()).toContain('People');
    expect(w.get('tbody tr').text()).toContain('2 of 3');
    expect(w.get('tbody tr').text()).toContain('Never');
  });

  it('keeps archived clients off the list and points to Contacts, Past clients', async () => {
    const archivedClient = { id: 'o2', name: 'Old Co', status: 'active', peopleLimit: 3, peopleActive: 1, notInvited: 0, projectId: null, projectName: null, phase: null, lastClientSignIn: null, codesThisMonth: 0, signInsThisMonth: 0, openSteps: 0, overdueSteps: 0, waitingOn: null, lastActivityAt: null, createdAt: '2026-10-01T00:00:00Z', archivedAt: '2026-11-10T00:00:00Z' };
    const active = { id: 'o1', name: 'Harbor Health', status: 'active', peopleLimit: 3, peopleActive: 2, notInvited: 0, projectId: null, projectName: null, phase: null, lastClientSignIn: null, codesThisMonth: 0, signInsThisMonth: 0, openSteps: 0, overdueSteps: 0, waitingOn: null, lastActivityAt: null, createdAt: '2026-11-12T15:00:00Z', archivedAt: null };
    mockApi({ 'GET /api/admin/projects': () => json(200, { clients: [active, archivedClient] }) });
    const w = mountWith(ClientList);
    await flushPromises();
    expect(w.text()).toContain('Harbor Health');
    expect(w.text()).not.toContain('Old Co');
    expect(w.text()).not.toContain('Restore');
    expect(w.findAll('.stage-section > h2').map((h) => h.text()).join(' ')).not.toContain('Archive');
    expect(w.text()).toContain('Archived clients are in');
    // Default onboarding steps lives in Settings, not on this page.
    expect(w.text()).not.toContain('Default onboarding steps');
  });
});
