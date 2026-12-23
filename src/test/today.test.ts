import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TodayView from '../views/admin/TodayView.vue';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const ORG = '11111111-1111-4111-8111-111111111111';
const soon = new Date(Date.now() + 3 * 86400_000).toISOString();
const data = {
  calls: [{ uid: 'c1', title: 'Discovery call', startsAt: soon, organizationId: ORG, organizationName: 'Youth camp nonprofit' }],
  clientSteps: [],
  tasks: [{ id: 't1', title: 'Send the proposal', dueOn: '2020-01-01', done: false, organizationId: ORG, organizationName: 'Youth camp nonprofit' }],
  followUps: [{ dealId: 'd1', organizationId: ORG, organizationName: 'Youth camp nonprofit', stage: 'contacted', followUpOn: '2020-01-01', nextStep: 'Call Jordan' }],
};
const stubs = { RouterLink: { template: '<a><slot /></a>' } };

beforeEach(() => {
  setActivePinia(createPinia());
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
    String(url) === '/api/admin/today' ? json(200, data) : json(404, { error: 'not_found' }));
});
afterEach(() => vi.restoreAllMocks());
const as = (role: 'owner' | 'assistant') => {
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: role };
};

describe('Today', () => {
  it('shows follow-ups and calls with links; the only controls are the task checkboxes', async () => {
    as('owner');
    const w = mount(TodayView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('1 follow-up due.');
    expect(w.text()).toContain('Call Jordan');
    expect(w.text()).toContain('Overdue');
    // A call three days away is not today: Today only links to it, and the Calendar's Upcoming list shows it.
    expect(w.text()).not.toContain('Discovery call');
    expect(w.text()).toContain('1 more item coming up');
    // Open tasks sit in the same list and can be checked off there; task creation lives on the Tasks page.
    const next = w.get('section[aria-labelledby="next-h"]');
    expect(next.text()).toContain('Send the proposal');
    expect(next.find('input[type="checkbox"]').exists()).toBe(true);
    expect(w.findAll('form')).toHaveLength(0);
    expect(w.findAll('input, button, select, textarea').every((e) => e.element.closest('section[aria-labelledby="next-h"]'))).toBe(true);
  });

  it('the assistant sees the same page read only, tasks included', async () => {
    as('assistant');
    const w = mount(TodayView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('Call Jordan');
    expect(w.findAll('input, button:not(.th-sort), form')).toHaveLength(0);
    expect(w.get('section[aria-labelledby="next-h"]').text()).toContain('Send the proposal');
  });
});

describe('Today with client steps', () => {
  it('lists onboarding steps waiting on the owner and counts them in the summary', async () => {
    as('owner');
    vi.mocked(fetch).mockImplementation(() => json(200, {
      ...data,
      clientSteps: [
        { stepId: 's1', title: 'Add the signing link', dueAt: null, organizationId: ORG, organizationName: 'Harbor Health', reason: 'owner_step' },
        { stepId: 's2', title: 'Pay the deposit invoice (25%)', dueAt: null, organizationId: ORG, organizationName: 'Harbor Health', reason: 'add_link' },
        { stepId: 's3', title: 'Upload your documents', dueAt: null, organizationId: ORG, organizationName: 'Harbor Health', reason: 'list_documents' },
      ],
    }));
    const w = mount(TodayView, { global: { stubs } });
    await flushPromises();
    // One row per client, showing only its next step, so three steps for one client are one client.
    expect(w.text()).toContain('1 client waiting on you');
    const moves = w.findAll('section[aria-labelledby="next-h"] .today-list > li').filter((li) => li.find('.kind').text() === 'Your move');
    expect(moves).toHaveLength(1);
    expect(w.text()).toContain('Add the signing link');
    expect(w.text()).not.toContain('Pay the deposit invoice');
    expect(w.text()).not.toContain('Upload your documents');
    expect(w.text()).toContain('Harbor Health');
  });

  it('shows the next step of each of several clients, with the action worded for the owner', async () => {
    as('owner');
    const ORG2 = '22222222-2222-4222-8222-222222222222';
    vi.mocked(fetch).mockImplementation(() => json(200, {
      ...data, followUps: [], tasks: [], calls: [],
      clientSteps: [
        { stepId: 's2', title: 'Pay the deposit invoice (25%)', dueAt: null, organizationId: ORG, organizationName: 'Harbor Health', reason: 'add_link' },
        { stepId: 's3', title: 'Upload your documents', dueAt: null, organizationId: ORG2, organizationName: 'Pine Camp', reason: 'list_documents' },
      ],
    }));
    const w = mount(TodayView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('2 clients waiting on you');
    expect(w.text()).toContain('Add the link: Pay the deposit invoice (25%)');
    expect(w.text()).toContain('List the documents needed: Upload your documents');
  });
});

describe('Today ranking', () => {
  it('puts overdue first, then today, then waiting client steps, and lists website leads', async () => {
    as('owner');
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
    vi.mocked(fetch).mockImplementation((url) => {
      if (String(url) === '/api/admin/organizations') {
        return json(200, { contacts: [
          { organizationId: ORG, name: 'Harbor Health', lifecycle: 'lead', tags: [], source: 'Contact form', origin: 'inbound', contactName: 'Casey M.',
            stage: 'to_contact', followUpOn: null, lastActivityAt: null, portalStage: null, active: true, emails: [], people: [], possibleDuplicateOf: null },
          { organizationId: ORG, name: 'Old lead', lifecycle: 'lead', tags: [], source: null, origin: 'inbound', contactName: null,
            stage: 'contacted', followUpOn: null, lastActivityAt: null, portalStage: null, active: true, emails: [], people: [], possibleDuplicateOf: null },
        ] });
      }
      if (String(url) !== '/api/admin/today') return json(404, { error: 'not_found' });
      return json(200, {
        calls: [],
        tasks: [{ id: 't2', title: 'Plan the week', dueOn: null, done: false, organizationId: null, organizationName: null }],
        clientSteps: [{ stepId: 's1', title: 'Add the signing link', dueAt: null, organizationId: ORG, organizationName: 'Harbor Health' }],
        followUps: [
          { dealId: 'd2', organizationId: ORG, organizationName: 'Camp', stage: 'contacted', followUpOn: today, nextStep: 'Due today' },
          { dealId: 'd1', organizationId: ORG, organizationName: 'Camp', stage: 'contacted', followUpOn: '2020-01-01', nextStep: 'Long overdue' },
        ],
      });
    });
    const w = mount(TodayView, { global: { stubs } });
    await flushPromises();
    const next = w.get('section[aria-labelledby="next-h"]');
    // One ranked list: overdue first, then due today, then undated client steps and new leads, then undated tasks.
    expect(next.findAll('.today-list > li strong').map((x) => x.text())).toEqual(['Long overdue', 'Due today', 'Add the signing link', 'Harbor Health', 'Plan the week']);
    expect(next.text()).toContain('Casey M. · Contact form');
    expect(next.text()).not.toContain('Old lead');
    expect(w.text()).toContain('Good');
  });
});

describe('Today Do next', () => {
  it('ranks clients and pipeline items in one list, marks the top item, and tags its urgency', async () => {
    as('owner');
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
    vi.mocked(fetch).mockImplementation((url) => {
      if (String(url) === '/api/admin/organizations') {
        return json(200, { contacts: [
          { organizationId: ORG, name: 'Harbor Health', lifecycle: 'lead', tags: [], source: 'Contact form', origin: 'inbound', contactName: 'Casey M.',
            stage: 'to_contact', followUpOn: null, lastActivityAt: null, portalStage: null, active: true, emails: [], people: [], possibleDuplicateOf: null },
        ] });
      }
      if (String(url) !== '/api/admin/today') return json(404, { error: 'not_found' });
      return json(200, {
        calls: [],
        tasks: [],
        clientSteps: [{ stepId: 's1', title: 'Add the signing link', dueAt: null, organizationId: ORG, organizationName: 'Harbor Health' }],
        followUps: [
          { dealId: 'd2', organizationId: ORG, organizationName: 'Camp', stage: 'contacted', followUpOn: today, nextStep: 'Due today' },
          { dealId: 'd1', organizationId: ORG, organizationName: 'Camp', stage: 'contacted', followUpOn: '2020-01-01', nextStep: 'Long overdue' },
        ],
      });
    });
    const w = mount(TodayView, { global: { stubs } });
    await flushPromises();
    const items = w.findAll('section[aria-labelledby="next-h"] .today-list > li');
    expect(items.map((li) => li.find('.row-title strong').text())).toEqual(['Long overdue', 'Due today', 'Add the signing link', 'Harbor Health']);
    expect(items[0]!.classes()).toContain('tone-overdue');
  });
});

describe('Today: No show on a call', () => {
  const started = new Date(Date.now() - 60_000).toISOString();
  const withCall = { ...data, followUps: [], tasks: [], calls: [{ uid: 'c9', title: 'Discovery call', startsAt: started, organizationId: ORG, organizationName: 'Youth camp nonprofit' }] };
  const noShowButton = (w: ReturnType<typeof mount>) => w.findAll('button').find((b) => b.text().startsWith('No show'));

  it('the owner marks a started call as a no show; the call leaves the list and a note says what happened', async () => {
    as('owner');
    let marked = false;
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
      if (String(url) === '/api/admin/bookings/c9/no-show' && init?.method === 'POST') { marked = true; return json(200, { ok: true }); }
      if (String(url) === '/api/admin/today') return json(200, marked ? { ...withCall, calls: [] } : withCall);
      return json(404, { error: 'not_found' });
    });
    const w = mount(TodayView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('Discovery call');
    await noShowButton(w)!.trigger('click');
    await flushPromises();
    expect(marked).toBe(true);
    expect(w.text()).not.toContain('Discovery call');
    expect(w.text()).toContain('Marked as a no show');
  });

  it('a call that has not started has no button, and the assistant never sees it', async () => {
    as('owner');
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
      String(url) === '/api/admin/today' ? json(200, { ...withCall, calls: [{ ...withCall.calls[0]!, startsAt: new Date(Date.now() + 3_600_000).toISOString() }] }) : json(404, { error: 'not_found' }));
    let w = mount(TodayView, { global: { stubs } });
    await flushPromises();
    expect(noShowButton(w)).toBeUndefined();
    vi.restoreAllMocks();
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => (String(url) === '/api/admin/today' ? json(200, withCall) : json(404, { error: 'not_found' })));
    as('assistant');
    w = mount(TodayView, { global: { stubs } });
    await flushPromises();
    expect(noShowButton(w)).toBeUndefined();
  });
});
