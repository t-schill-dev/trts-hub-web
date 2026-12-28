import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import axe from 'axe-core';
import HomeView from '../views/HomeView.vue';
import GettingStartedView from '../views/client/GettingStartedView.vue';
import ComingSoonView from '../views/client/ComingSoonView.vue';
import PortalLayout from '../components/PortalLayout.vue';
import StepsPanel from '../components/StepsPanel.vue';
import { useSession } from '../stores/session';
import { site } from '../config/site';
import type { ClientStep, Overview } from '../lib/clientApi';
import type { ClientPage, SigningCounter, Step } from '../lib/adminApi';

// Phase 3 screens: client Home, Getting started, the portal frame, and the
// admin steps panel. Tested with open, half-done, finished and empty data.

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

const NAMES = ['home', 'getting-started', 'project', 'actions', 'messages', 'files', 'requirements', 'invoices', 'updates', 'help', 'account', 'more', 'sign-in'];
function makeRouter() {
  const Empty = { template: '<div />' };
  return createRouter({
    history: createMemoryHistory(),
    routes: [...NAMES.map((name) => ({ path: name === 'home' ? '/' : `/${name}`, name, component: Empty })), { path: '/admin/clients/:id', name: 'organization-project', component: Empty }],
  });
}
async function mountWith(component: any, props: Record<string, unknown> = {}, at = '/') {
  const router = makeRouter();
  router.push(at);
  await router.isReady();
  const w = mount(component, { props, global: { plugins: [router] }, attachTo: document.body });
  await flushPromises();
  return w;
}

/** Automated accessibility check (colour contrast is checked by hand: jsdom cannot render colours). */
async function noAxeViolations(el: Element) {
  const r = await axe.run(el, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
}

beforeEach(() => {
  setActivePinia(createPinia());
  useSession().me = { role: 'client', email: 'dana@harbor.example', displayName: 'Dana Reyes', isApprover: true };
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

const contact = { name: 'Robin Vale', title: 'Founder', email: 'saige@studio.example' };
const overview = (o: Partial<Overview> = {}): Overview => ({
  project: { name: 'Staff course', phase: 'onboarding', organizationName: 'Harbor Health', isApprover: true },
  nextStep: {
    id: 's3',
    title: 'Sign the Services Agreement',
    body: 'This happens outside the portal.',
    type: 'external_link',
    link: 'https://app.pandadoc.example/s/abc',
    linkSlot: 'agreement',
    state: 'not_started',
    signingProvider: 'pandadoc',
  },
  approverStep: null,
  stepsDone: 2,
  stepsTotal: 7,
  waitingOnYou: [],
  waitingOnApprover: [],
  waitingOnOwner: [{ id: 's5', title: 'Upload your documents', type: 'upload_request', linkSlot: null }],
  contact,
  ...o,
});

const step = (s: Partial<ClientStep> & Pick<ClientStep, 'id' | 'type' | 'title'>): ClientStep => ({
  body: '',
  link: null,
  linkSlot: null,
  state: 'not_started',
  forYou: true,
  signingProvider: null,
  completedAt: null,
  completedByName: null,
  lockedByTitle: null,
  lockedBySlot: null,
  items: [],
  ...s,
});
const sevenSteps = (): ClientStep[] => [
  step({ id: 's1', type: 'info', title: 'Welcome to your project space', state: 'done' }),
  step({ id: 's2', type: 'info', title: 'Your proposal', state: 'done' }),
  step({ id: 's3', type: 'external_link', title: 'Sign the Services Agreement', linkSlot: 'agreement', link: 'https://app.pandadoc.example/s/abc', signingProvider: 'pandadoc' }),
  step({ id: 's4', type: 'external_link', title: 'Pay the deposit invoice (25%)', linkSlot: 'deposit_invoice', link: 'https://invoice.example/1', state: 'waiting_on_owner' }),
  step({
    id: 's5', type: 'upload_request', title: 'Upload your documents', state: 'in_progress',
    items: [
      { id: 'i1', label: 'Current slide deck', status: 'received', receivedAt: '2026-11-12T15:00:00Z' },
      { id: 'i2', label: 'Brand guide', status: 'still_needed', receivedAt: null },
    ],
  }),
  step({ id: 's6', type: 'approval', title: 'Review the course material' }),
  step({ id: 's7', type: 'external_link', title: 'Book your kickoff call', linkSlot: 'kickoff', link: 'https://cal.example/k', state: 'locked', lockedBySlot: 'deposit_invoice', lockedByTitle: 'Pay the deposit invoice (25%)' }),
];

describe('client Home', () => {
  it('shows the agreement as the next step, opening outside the portal in a new tab', async () => {
    mockApi({ 'GET /api/me/overview': () => json(200, overview()), 'POST /api/me/steps/s3/opened': () => json(200, { ok: true }) });
    const w = await mountWith(HomeView);
    expect(w.get('h1').text()).toBe('Home');
    expect(w.text()).toMatch(/Good (morning|afternoon|evening), Dana Reyes\./);
    const card = w.get('.next-step');
    expect(card.text()).toContain('Sign the Services Agreement');
    expect(card.text()).toContain('Opens in PandaDoc, outside the portal');
    expect(card.text()).toContain('2 of 7 onboarding steps done');
    const link = card.get('a.main-button');
    expect(link.attributes()).toMatchObject({ target: '_blank', href: 'https://app.pandadoc.example/s/abc' });
    expect(link.text()).toContain('Open the agreement in PandaDoc');
    expect(link.text()).toContain('(opens in a new tab)');

    await link.trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.method === 'POST' && c.path === '/api/me/steps/s3/opened')).toBe(true);
  });

  it('shows the phases in words and who has the ball', async () => {
    mockApi({ 'GET /api/me/overview': () => json(200, overview()) });
    const w = await mountWith(HomeView);
    const phases = w.findAll('.phase-strip li').map((li) => li.text());
    expect(phases).toEqual(['OnboardingNow (current stage)', 'ProjectLater', 'Wrap-upLater']);
    expect(w.text()).toContain('Waiting on you');
    expect(w.text()).toContain(`${site.ownerFirstName} is working on it`);
    // Uploading documents is the client's job, so it is listed under "Waiting on you"
    expect(w.get('.two-col > div:first-child').text()).toContain('Upload your documents');
    expect(w.get('.contact-card').text()).toContain('Robin Vale');
    expect(w.get('.contact-card').text()).toContain(site.replyPromise);
  });

  it('says plainly when nothing is waiting, and never "All caught up"', async () => {
    mockApi({
      'GET /api/me/overview': () =>
        json(200, overview({ nextStep: null, stepsDone: 4, waitingOnYou: [], waitingOnOwner: [] })),
    });
    const w = await mountWith(HomeView);
    expect(w.text()).toContain('Nothing needs you right now.');
    expect(w.text()).not.toMatch(/all caught up/i);
    expect(w.text()).toContain('4 of 7 onboarding steps done');
  });

  it('handles a person with no name and no project yet', async () => {
    useSession().me = { role: 'client', email: 'x@y.example', displayName: '', isApprover: false };
    mockApi({ 'GET /api/me/overview': () => json(200, overview({ project: null, nextStep: null, stepsTotal: 0, stepsDone: 0, waitingOnYou: [], waitingOnOwner: [] })) });
    const w = await mountWith(HomeView);
    expect(w.text()).toMatch(/Good (morning|afternoon|evening)\./);
    expect(w.text()).not.toMatch(/, \./);
    expect(w.text()).toContain('Your project space is being set up.');
  });

  it('says what to do when Home cannot load, calmly, with a way to try again', async () => {
    let fail = true;
    mockApi({ 'GET /api/me/overview': () => (fail ? json(500, { error: 'server_error' }) : json(200, overview())) });
    const w = await mountWith(HomeView);
    expect(w.find('[role="alert"]').exists()).toBe(false);
    const box = w.get('.load-problem');
    expect(box.attributes('role')).toBe('status');
    expect(box.text()).toContain('Nothing you did caused this.');
    expect(box.text()).toContain('Help and contact');
    fail = false;
    await box.get('button').trigger('click');
    await flushPromises();
    expect(w.find('.load-problem').exists()).toBe(false);
    expect(w.get('.next-step').text()).toContain('Sign the Services Agreement');
  });

  it('does not list the next step again under Waiting on you, and links the other items', async () => {
    mockApi({
      'GET /api/me/overview': () =>
        json(200, overview({ waitingOnYou: [{ id: 's6', title: 'Upload your documents', type: 'upload_request', linkSlot: null }] })),
    });
    const w = await mountWith(HomeView);
    const mine = w.get('.two-col > div:first-child');
    expect(mine.text()).not.toContain('Sign the Services Agreement');
    expect(mine.get('a').attributes('href')).toBe('/getting-started#step-s6');
  });

  it('asks the client to approve a review step as their next step', async () => {
    mockApi({
      'GET /api/me/overview': () =>
        json(200, overview({
          nextStep: { ...overview().nextStep!, id: 's6', title: 'Review the course material', body: 'Take a look at the material.', type: 'approval', link: null, linkSlot: null },
          waitingOnYou: [],
        })),
    });
    const w = await mountWith(HomeView);
    expect(w.get('.next-step').text()).toContain('Review the course material');
  });

  it("says what the owner is doing in the owner's words, not the client's task title", async () => {
    mockApi({
      'GET /api/me/overview': () =>
        json(200, overview({
          waitingOnOwner: [
            { id: 's4', title: 'Pay the deposit invoice (25%)', type: 'external_link', linkSlot: 'deposit_invoice' },
            { id: 's5', title: 'Upload your documents', type: 'upload_request', linkSlot: null },
          ],
        })),
    });
    const w = await mountWith(HomeView);
    const owner = w.get('.two-col > div:last-child');
    expect(owner.text()).toContain('Confirming your deposit payment');
    expect(owner.text()).not.toContain('Marking your documents Received');
    expect(owner.text()).not.toContain('Upload your documents');
    expect(w.get('.two-col > div:first-child').text()).toContain('Upload your documents');
  });

  it('shows at most 4 items per list and points to Getting started for the rest', async () => {
    const many = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, title: `Step ${id}`, type: 'info' as const, linkSlot: null }));
    mockApi({ 'GET /api/me/overview': () => json(200, overview({ waitingOnYou: many, waitingOnOwner: [] })) });
    const w = await mountWith(HomeView);
    const mine = w.get('.two-col > div:first-child');
    expect(mine.findAll('li')).toHaveLength(4);
    expect(mine.text()).toContain('And 2 more in Getting started.');
  });

  it("does not ask a teammate to do the approver's step", async () => {
    useSession().me = { role: 'client', email: 'sam@harbor.example', displayName: 'Sam Ortiz', isApprover: false };
    const agreement = overview().nextStep;
    mockApi({
      'GET /api/me/overview': () =>
        json(200, overview({
          project: { name: 'Staff course', phase: 'onboarding', organizationName: 'Harbor Health', isApprover: false },
          nextStep: null,
          waitingOnOwner: [],
          approverStep: agreement,
          waitingOnApprover: [{ id: 's4', title: 'Pay the deposit invoice (25%)', type: 'external_link', linkSlot: 'deposit_invoice' }],
        })),
    });
    const w = await mountWith(HomeView);
    const card = w.get('.next-step');
    expect(card.text()).toContain('Sign the Services Agreement');
    expect(card.text()).toContain('This step is for your named approver.');
    expect(card.find('.main-button').exists()).toBe(false);
    expect(card.get('a').attributes('href')).toBe('/getting-started#step-s3');
    const mine = w.get('.two-col > div:first-child');
    expect(mine.text()).toContain('Waiting on your approver');
    expect(mine.text()).toContain('Pay the deposit invoice (25%)');
    expect(mine.text()).toContain('Nothing right now.');
    // Home asks the overview only; the step list is not needed
    expect(calls.some((c) => c.path === '/api/me/steps')).toBe(false);
    await noAxeViolations(w.element.parentElement!);
  });

  it('keeps the contact card while the project is being set up, and hides empty contact lines', async () => {
    mockApi({
      'GET /api/me/overview': () =>
        json(200, overview({ project: null, nextStep: null, stepsTotal: 0, stepsDone: 0, waitingOnYou: [], waitingOnOwner: [], contact: { name: 'Robin Vale', title: '', email: '' } })),
    });
    const w = await mountWith(HomeView);
    const card = w.get('.contact-card');
    expect(card.text()).toContain('Robin Vale');
    expect(card.findAll('p').every((p) => p.text().trim() !== '')).toBe(true);
    expect(card.find('a[href^="mailto:"]').exists()).toBe(false);
    expect(card.text()).toContain('Help and contact');
  });

  it("says You're all set when every onboarding step is finished", async () => {
    mockApi({ 'GET /api/me/overview': () => json(200, overview({ nextStep: null, stepsDone: 7, waitingOnYou: [], waitingOnOwner: [] })) });
    const w = await mountWith(HomeView);
    expect(w.get('.next-step').text()).toContain("You're all set.");
  });

  it('marks every phase Done and thanks the client when the project is closed', async () => {
    mockApi({
      'GET /api/me/overview': () =>
        json(200, overview({
          project: { name: 'Staff course', phase: 'closed', organizationName: 'Harbor Health', isApprover: true },
          nextStep: null, waitingOnYou: [], waitingOnOwner: [],
        })),
    });
    const w = await mountWith(HomeView);
    expect(w.findAll('.phase-strip li').map((li) => li.text())).toEqual(['OnboardingDone', 'ProjectDone', 'Wrap-upDone']);
    expect(w.get('.next-step').text()).toContain('Your project is wrapped up.');
    expect(w.text()).not.toContain('Where things stand');
  });

  it('passes the automated accessibility check', async () => {
    mockApi({ 'GET /api/me/overview': () => json(200, overview()) });
    const w = await mountWith(HomeView);
    await noAxeViolations(w.element.parentElement!);
  });
});

describe('Getting started', () => {
  const routes = (steps = sevenSteps()) => ({
    'GET /api/me/steps': () => json(200, { phase: 'onboarding', steps }),
    'GET /api/me/overview': () => json(200, overview()),
  });

  it('groups the 7 steps and writes every status in words', async () => {
    mockApi(routes());
    const w = await mountWith(GettingStartedView);
    expect(w.text()).toContain('2 of 7 done');
    expect(w.findAll('.step-group h2').map((h) => h.text())).toEqual([
      'Get to know your portal', 'Make it official', 'Get ready to start',
    ]);
    const tags = w.findAll('.task .task-head .tag').map((t) => t.text());
    expect(tags).toEqual([
      'Done', 'Done', 'Waiting for your signature', `Waiting on ${site.ownerFirstName}`, 'In progress', 'Needs your approval', 'Can start after your deposit',
    ]);
    expect(w.text()).toContain('1 of 2 received');
    expect(w.text()).toContain('Still needed');
    // uploading happens under Actions and Files, never on this page
    expect(w.find('#step-s5 input[type=file]').exists()).toBe(false);
    expect(w.get('#step-s5').text()).toContain('Upload your documents in Files.');
    // the locked kickoff has no button yet
    const kickoff = w.get('#step-s7');
    expect(kickoff.find('a.main-button').exists()).toBe(false);
    expect(kickoff.text()).toContain('Opens the booking calendar, outside the portal');
  });

  it('review and approve: Approve closes it; Request changes needs a note and waits on the owner', async () => {
    mockApi({ ...routes(), 'POST /api/me/steps/s6/decide': () => json(200, { ok: true }) });
    const w = await mountWith(GettingStartedView);
    const row = () => w.get('#step-s6');
    expect(row().findAll('button').map((b) => b.text())).toEqual(['Approve', 'Request changes']);
    await row().findAll('button').find((b) => b.text() === 'Approve')!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.path === '/api/me/steps/s6/decide')!.body).toEqual({ decision: 'approve' });

    await row().findAll('button').find((b) => b.text() === 'Request changes')!.trigger('click');
    await row().get('textarea').setValue('Please shorten section 2');
    await row().get('form').trigger('submit');
    await flushPromises();
    expect(calls.filter((c) => c.path === '/api/me/steps/s6/decide').at(-1)!.body).toEqual({ decision: 'changes', comment: 'Please shorten section 2' });
  });

  it('review and approve: asks for a note before sending a change request, and shows the waiting state', async () => {
    mockApi({ ...routes(), 'POST /api/me/steps/s6/decide': () => json(200, { ok: true }) });
    const w = await mountWith(GettingStartedView);
    await w.get('#step-s6').findAll('button').find((b) => b.text() === 'Request changes')!.trigger('click');
    await w.get('#step-s6').get('form').trigger('submit');
    await flushPromises();
    expect(w.text()).toContain('Tell us what to change');
    expect(calls.filter((c) => c.path.endsWith('/decide'))).toEqual([]);

    mockApi({
      ...routes(),
      'GET /api/me/steps': () => json(200, { phase: 'onboarding', steps: sevenSteps().map((x) => (x.id === 's6' ? { ...x, state: 'waiting_on_owner', changesRequested: true } : x)) }),
    });
    const w2 = await mountWith(GettingStartedView);
    expect(w2.get('#step-s6').text()).toContain('Changes requested');
    expect(w2.get('#step-s6').text()).toContain('You asked for changes');
    expect(w2.get('#step-s6').find('button').exists()).toBe(false);
  });

  it('shows the review as approved once it is done', async () => {
    mockApi({
      ...routes(),
      'GET /api/me/steps': () =>
        json(200, { phase: 'onboarding', steps: sevenSteps().map((x) => (x.id === 's6' ? { ...x, state: 'done', completedByName: 'Lee Park', completedAt: '2026-11-12T15:00:00Z' } : x)) }),
    });
    const w = await mountWith(GettingStartedView);
    expect(w.get('#step-s6').text()).toContain('Approved by Lee Park');
    expect(w.get('#step-s6').find('button').exists()).toBe(false);
  });

  it('tells the client when the link or the document list is still to come (empty values)', async () => {
    const steps = sevenSteps().map((s) =>
      s.id === 's3' ? { ...s, link: null, signingProvider: null, state: 'waiting_on_owner' as const } : s.id === 's5' ? { ...s, items: [], state: 'waiting_on_owner' as const } : s,
    );
    mockApi(routes(steps));
    const w = await mountWith(GettingStartedView);
    expect(w.get('#step-s3').text()).toContain(`${site.ownerFirstName} will add the link here.`);
    expect(w.get('#step-s3').find('a.main-button').exists()).toBe(false);
    expect(w.get('#step-s5').text()).toContain('Upload your documents in Files.');
    expect(w.get('#step-s5').text()).not.toContain('Waiting on');
    expect(w.get('#step-s5').find('input[type=file]').exists()).toBe(false);
  });

  it('shows the all set message when every step is finished', async () => {
    const steps = sevenSteps().map((s) => ({ ...s, state: 'done' as const }));
    mockApi(routes(steps));
    const w = await mountWith(GettingStartedView);
    expect(w.text()).toContain('7 of 7 done');
    expect(w.text()).toContain("You're all set.");
  });

  it('passes the automated accessibility check', async () => {
    mockApi(routes());
    const w = await mountWith(GettingStartedView);
    await noAxeViolations(w.element.parentElement!);
  });
});

describe('portal frame', () => {
  it('has the menu in the planned order, marks the current page, and a 5-tab bar for phones', async () => {
    mockApi({ 'GET /api/me/overview': () => json(200, overview()) });
    const w = await mountWith(PortalLayout, {}, '/getting-started');
    const sidebar = w.get('nav.sidebar');
    expect(sidebar.attributes('aria-label')).toBe('Portal');
    expect(sidebar.findAll('.nav-item').map((a) => a.text())).toEqual([
      'Home', 'Getting started', 'Your project', 'Actions', 'Messages', 'Files', 'Requirements', 'Invoices',
      'Updates', 'Help and contact', 'Your account',
    ]);
    expect(sidebar.get('[aria-current="page"]').text()).toBe('Getting started');
    expect(sidebar.text()).toContain('Harbor Health');
    expect(sidebar.text()).toContain('Staff course');
    expect(sidebar.text()).toContain(site.brandName);
    const tabs = w.get('nav.tabbar');
    expect(tabs.findAll('.tab').map((t) => t.text())).toEqual(['Home', 'Steps', 'Messages', 'Files', 'More']);
    // Getting started is a phone tab now; the current tab follows the page
    expect(tabs.get('[aria-current="page"]').text()).toBe('Steps');
  });

  it('keeps Getting started in the menu, marked Complete, after onboarding', async () => {
    mockApi({
      'GET /api/me/overview': () => json(200, overview({ project: { name: 'Staff course', phase: 'project', organizationName: 'Harbor Health', isApprover: true } })),
    });
    const w = await mountWith(PortalLayout);
    expect(w.findAll('.nav-item')[1]!.text()).toContain('Getting started');
    expect(w.findAll('.nav-item')[1]!.text()).toContain('Complete');
  });

  it('opens a calm Coming soon page for later areas', async () => {
    const w = await mountWith(ComingSoonView, { area: 'files' });
    expect(w.get('h1').text()).toBe('Files');
    expect(w.text()).toContain('Coming soon:');
  });
});

// ---------------------------------------------------------------- admin

const adminStep = (s: Partial<Step> & Pick<Step, 'id' | 'type' | 'title'>): Step => ({
  forWhom: 'client_team',
  body: '',
  link: null,
  linkSlot: null,
  sortOrder: 1,
  dueAt: null,
  status: 'open',
  state: 'not_started',
  completedAt: null,
  completedByName: null,
  completedByOwner: false,
  signingProvider: null,
  linkSentAt: null,
  clientOpenedAt: null,
  unlocksAfterStepId: null,
  items: [],
  ...s,
});
const project = (steps: Step[]): ClientPage['projects'][number] => ({
  id: 'proj-1', name: 'Staff course', phase: 'onboarding', approverPersonId: 'p1', includedRounds: 2, steps,
});
const counter = (pandadoc: number): SigningCounter => ({
  monthStart: '2026-11-01T04:00:00Z',
  providers: [
    { provider: 'pandadoc', used: pandadoc, limit: 5 },
    { provider: 'documenso', used: 0, limit: 5 },
  ],
  suggested: pandadoc < 5 ? 'pandadoc' : 'documenso',
});
const adminSteps = () => [
  adminStep({ id: 'a1', type: 'info', title: 'Welcome', status: 'done', state: 'done' }),
  adminStep({ id: 'a3', type: 'external_link', title: 'Sign the Services Agreement', linkSlot: 'agreement', link: 'https://app.pandadoc.example/s/1', signingProvider: 'pandadoc', linkSentAt: '2026-11-12T15:00:00Z' }),
  adminStep({ id: 'a4', type: 'external_link', title: 'Pay the deposit invoice (25%)', linkSlot: 'deposit_invoice', link: 'https://invoice.example/1', state: 'waiting_on_owner', clientOpenedAt: '2026-11-12T16:00:00Z' }),
  adminStep({ id: 'a5', type: 'upload_request', title: 'Upload your documents', state: 'waiting_on_owner' }),
  adminStep({ id: 'a6', type: 'acknowledge', title: 'Review the course material', status: 'done', state: 'done', completedByName: 'Lee Park', completedAt: '2026-11-12T17:00:00Z' }),
];

describe('admin steps panel', () => {
  const mountPanel = (steps = adminSteps(), used = 2) => {
    mockApi({
      'GET /api/admin/organizations/org-1/signing-counter': () => json(200, counter(used)),
      'PATCH /api/admin/steps/a3': () => json(200, { ok: true }),
      'PATCH /api/admin/steps/a4': () => json(200, { ok: true }),
      'PUT /api/admin/steps/a5/upload-items': (b) => json(200, { items: b.items.map((i: any, n: number) => ({ id: `i${n}`, label: i.label, status: 'still_needed', receivedAt: null })) }),
      'POST /api/admin/upload-items/i1/received': () => json(200, { ok: true }),
      'GET /api/admin/organizations/org-1/files': () => json(200, { files: [{ id: 'f1', folder: 'from_owner', name: 'Proposal.pdf', size: 1000, contentType: 'application/pdf', readOnly: true, addedAt: '2026-11-10T15:00:00Z', purpose: 'proposal' }] }),
      'POST /api/admin/steps/a3/remove': () => json(200, { ok: true }),
      'POST /api/admin/steps/a6/remove': () => json(200, { ok: true }),
      'POST /api/admin/steps/a3/move': () => json(200, { ok: true }),
      'POST /api/admin/projects/proj-1/phase': () => json(200, { ok: true }),
      'GET /api/admin/organizations/org-1/actions': () => json(200, { actions: [] }),
      'POST /api/admin/steps/a3/action': () => json(201, { id: 'x1', kind: 'other', title: 'Sign the Services Agreement', note: '', linkUrl: 'https://app.pandadoc.example/s/1', dueOn: null, status: 'open', createdAt: '2026-12-04T20:00:00Z', closedAt: null, closedBy: null, stepId: 'a3' }),
    });
    return mountWith(StepsPanel, { organizationId: 'org-1', project: project(steps) });
  };
  /** Steps start collapsed; open every one, the way a person would click through them. */
  const openAll = async (mounted: any): Promise<Awaited<ReturnType<typeof mountPanel>>> => {
    const w = await mounted;
    for (const b of w.findAll('.step-row-head')) if (b.attributes('aria-expanded') === 'false') await b.trigger('click');
    return w;
  };

  beforeEach(() => {
    useSession().me = { role: 'admin', email: 'o@trts.example', needsSecondStep: false, staffRole: 'owner' };
  });

  it('the assistant sees the steps with no change controls', async () => {
    useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' };
    const w = await openAll(mountPanel());
    const labels = w.findAll('button').map((b) => b.text());
    for (const l of labels) expect(l).not.toMatch(/^(Mark|Skip|Reopen|Edit|Send to client|Move to Project)/);
  });

  it('shows the signing counter, who confirmed, and that the client opened the invoice', async () => {
    const w = await mountPanel();
    expect(w.text()).toContain('PandaDoc: 2 of 5 used this month');
    // Done steps are folded to one line; their details open on request.
    expect(w.text()).not.toContain('Confirmed by Lee Park on');
    await w.findAll('button').find((b) => b.classes().includes('step-row-head') && b.text().includes('Review the course material'))!.trigger('click');
    await openAll(w);
    expect(w.text()).toContain('Confirmed by Lee Park on');
    expect(w.text()).toContain('The client opened it on');
    expect(w.text()).toContain('Your turn');
    expect(w.text()).toContain('E-signature allowance');
  });

  it('sends a step to the client as an action, with the agreement link', async () => {
    const w = await openAll(mountPanel());
    const btn = w.findAll('button').find((b) => b.text().startsWith('Send to client as action') && b.text().includes('Services Agreement'))!;
    await btn.trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.method === 'POST' && c.path === '/api/admin/steps/a3/action')).toBe(true);
    expect(w.text()).toContain('sent to the client as an action');
  });

  it('marks the deposit paid', async () => {
    const w = await openAll(mountPanel());
    const btn = w.findAll('button').find((b) => b.text().startsWith('Mark paid'))!;
    await btn.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.method === 'PATCH' && c.path === '/api/admin/steps/a4')!.body).toEqual({ status: 'done' });
    expect(w.text()).toContain('marked done');
  });

  it('a skipped invoice is not shown as paid or done: grey, an arrow and "Skipped, not paid"', async () => {
    const steps = adminSteps().map((x) => (x.id === 'a4' ? { ...x, status: 'skipped' as const, state: 'skipped' as const } : x));
    const w = await mountPanel(steps);
    const row = w.get('#step-a4');
    expect(row.classes()).toContain('is-skipped');
    expect(row.classes()).not.toContain('is-done');
    expect(row.text()).toContain('Skipped, not paid');
    expect(w.get('#steps-heading').text()).toContain('2 of 5 done, 1 skipped');
    const paid = await mountPanel(adminSteps().map((x) => (x.id === 'a4' ? { ...x, status: 'done' as const, state: 'done' as const } : x)));
    expect(paid.get('#step-a4').text()).toContain('Paid');
    expect(paid.get('#step-a4').classes()).toContain('is-done');
  });

  it('has no Reopen button; steps move, edit and remove like deliverables', async () => {
    const w = await mountPanel();
    expect(w.findAll('button').some((b) => b.text().startsWith('Reopen'))).toBe(false);
    // drag and drop: pick up the grip of one step, drop it on another row; the arrow keys on the grip move it one place
    const rows = w.findAll('li.admin-step');
    const dt = { setData: () => {}, setDragImage: () => {}, effectAllowed: '', dropEffect: '' };
    await rows[1]!.get('.drag-handle').trigger('dragstart', { dataTransfer: dt });
    await rows[3]!.trigger('dragover', { dataTransfer: dt });
    expect(rows[3]!.classes()).toContain('reorder-below');
    await rows[3]!.trigger('drop', { dataTransfer: dt });
    await flushPromises();
    expect(calls.find((c) => c.path === '/api/admin/steps/a3/move')!.body).toEqual({ toIndex: 3 });
    await rows[1]!.get('.drag-handle').trigger('keydown', { key: 'ArrowDown' });
    await flushPromises();
    expect(calls.filter((c) => c.path === '/api/admin/steps/a3/move').at(-1)!.body).toEqual({ toIndex: expect.any(Number) });
    expect(w.findAll('button').some((b) => b.text().startsWith('Move up'))).toBe(false);
    // a step nothing happened on goes at once, without a warning
    await w.findAll('button').find((b) => b.text() === 'Remove: Sign the Services Agreement')!.trigger('click');
    await flushPromises();
    expect(w.find('[role="alertdialog"]').exists()).toBe(false);
    expect(calls.find((c) => c.path === '/api/admin/steps/a3/remove')!.body).toEqual({ force: false });
  });

  it('shows the attached proposal file name in the Your proposal step, linked to the Files tab', async () => {
    const w = await mountPanel([adminStep({ id: 'a2', type: 'info', title: 'Your proposal', status: 'done', state: 'done' }), ...adminSteps()]);
    await flushPromises();
    expect(w.find('li.proposal-row').exists()).toBe(false); // no extra step: it lives inside the existing one
    const step = w.findAll('li.admin-step').find((r) => r.text().includes('Your proposal'))!;
    await step.get('button.step-row-head').trigger('click');
    await flushPromises();
    expect(step.text()).toContain('Proposal.pdf');
    expect(step.findAll('a').some((l) => l.attributes('href')?.includes('tab=files'))).toBe(true);
  });

  it('warns in a popup before removing or editing a step that already happened, and removes only after confirming', async () => {
    const w = await mountPanel();
    await w.findAll('button').find((b) => b.text() === 'Remove: Review the course material')!.trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.path === '/api/admin/steps/a6/remove')).toBe(false);
    const dialog = w.get('[role="alertdialog"]');
    expect(dialog.text()).toContain('Something already happened on this step');
    expect(dialog.text()).toContain('marked done');
    await dialog.findAll('button').find((b) => b.text() === 'Cancel')!.trigger('click');
    expect(w.find('[role="alertdialog"]').exists()).toBe(false);
    await w.findAll('button').find((b) => b.text() === 'Remove: Review the course material')!.trigger('click');
    await w.get('[role="alertdialog"]').findAll('button').find((b) => b.text() === 'Yes, remove it')!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.path === '/api/admin/steps/a6/remove')!.body).toEqual({ force: true });
    // editing a finished step asks first, then opens the edit form with a Status choice (instead of a Reopen button)
    await w.findAll('button').find((b) => b.text() === 'Edit: Review the course material')!.trigger('click');
    expect(w.get('[role="alertdialog"]').text()).toContain('Change');
    await w.get('[role="alertdialog"]').findAll('button').find((b) => b.text() === 'Yes, change it')!.trigger('click');
    expect(w.find('[role="alertdialog"]').exists()).toBe(false);
    expect(w.find('#edit-status-a6').exists()).toBe(true);
  });

  it('a booking step without a link opens Add link with the kickoff call page filled in', async () => {
    const { site } = await import('../config/site');
    const steps = [...adminSteps(), adminStep({ id: 'a7', type: 'external_link', title: 'Book your kickoff call', linkSlot: 'kickoff', link: null })];
    const w = await openAll(mountPanel(steps));
    await w.findAll('button').find((b) => b.text().startsWith('Add link') && b.text().includes('Book your kickoff call'))!.trigger('click');
    expect((w.get('#link-a7').element as HTMLInputElement).value).toBe(site.kickoffCallUrl);
    expect(w.text()).toContain('Filled in with your kickoff call booking page');
  });

  it('suggests Documenso once PandaDoc is used up, and saves the link with the chosen tool', async () => {
    const w = await openAll(mountPanel(adminSteps(), 5));
    expect(w.text()).toContain('use Documenso for the next agreement');
    await w.findAll('button').find((b) => b.text().startsWith('Edit link') && b.text().includes('Services Agreement'))!.trigger('click');
    await w.get('#link-a3').setValue('https://app.documenso.example/sign/9');
    await w.get('input[value="documenso"]').setValue(true);
    await w.get('form.confirm').trigger('submit');
    await flushPromises();
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({
      link: 'https://app.documenso.example/sign/9',
      signingProvider: 'documenso',
    });
  });

  it('lists the documents to ask for', async () => {
    const w = await openAll(mountPanel());
    await w.findAll('button').find((b) => b.text().startsWith('Add documents'))!.trigger('click');
    await w.get('#item-a5-0').setValue('Current slide deck');
    await w.findAll('button').find((b) => b.text() === 'Add document')!.trigger('click');
    await w.get('#item-a5-1').setValue('Brand guide');
    await w.findAll('button').find((b) => b.text() === 'Save list')!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.method === 'PUT')!.body).toEqual({ items: [{ label: 'Current slide deck' }, { label: 'Brand guide' }] });
  });

  it('offers Move to Project phase only when every step is finished', async () => {
    let w = await mountPanel();
    expect(w.findAll('button').some((b) => b.text() === 'To Project phase')).toBe(false);
    w.unmount();
    w = await mountPanel(adminSteps().map((s) => ({ ...s, status: 'done' as const, state: 'done' as const })));
    await w.findAll('button').find((b) => b.text() === 'To Project phase')!.trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.path === '/api/admin/projects/proj-1/phase' && c.body.to === 'project')).toBe(true);
  });

  it('passes the automated accessibility check', async () => {
    const w = await mountPanel();
    await noAxeViolations(w.element.parentElement!);
  });
});
