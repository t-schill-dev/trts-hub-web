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
    String(url) === '/api/admin/crm/today' ? json(200, data) : json(404, { error: 'not_found' }));
});
afterEach(() => vi.restoreAllMocks());
const as = (role: 'owner' | 'assistant') => {
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: role };
};

describe('Today', () => {
  it('shows follow-ups and calls with links; the only controls are the owner\'s task form and Done buttons', async () => {
    as('owner');
    const w = mount(TodayView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('1 follow-up due.');
    expect(w.text()).toContain('Call Jordan');
    expect(w.text()).toContain('Overdue');
    expect(w.text()).toContain('Discovery call');
    expect(w.text()).toContain('Open record');
    // Open tasks are listed under Your tasks (see tasksPanel.test.ts); nothing else on the page can be changed.
    expect(w.get('section[aria-labelledby="own-tasks-h"]').text()).toContain('Send the proposal');
    expect(w.findAll('input, button, form, select, textarea').every((e) => e.element.closest('section[aria-labelledby="own-tasks-h"]'))).toBe(true);
  });

  it('the assistant sees the same page read only, tasks included', async () => {
    as('assistant');
    const w = mount(TodayView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('Call Jordan');
    expect(w.findAll('input, button:not(.th-sort), form')).toHaveLength(0);
    expect(w.get('section[aria-labelledby="own-tasks-h"]').text()).toContain('Send the proposal');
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
    expect(w.text()).toContain('3 client steps for you to move');
    expect(w.text()).toContain('Add the signing link');
    // A client's step shows what the owner has to do, never just the client's task.
    expect(w.text()).toContain('Add the link: Pay the deposit invoice (25%)');
    expect(w.text()).toContain('List the documents needed: Upload your documents');
    expect(w.text()).not.toContain('Waiting on you');
    expect(w.text()).toContain('Harbor Health');
  });
});

describe('Today ranking', () => {
  it('puts overdue first, then today, then waiting client steps, and lists website leads', async () => {
    as('owner');
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
    vi.mocked(fetch).mockImplementation((url) => {
      if (String(url) === '/api/admin/crm/contacts') {
        return json(200, { contacts: [
          { organizationId: ORG, name: 'Harbor Health', lifecycle: 'lead', tags: [], source: 'Contact form', origin: 'inbound', contactName: 'Casey M.',
            stage: 'to_contact', followUpOn: null, lastActivityAt: null, portalStage: null, active: true, emails: [], people: [], possibleDuplicateOf: null },
          { organizationId: ORG, name: 'Old lead', lifecycle: 'lead', tags: [], source: null, origin: 'inbound', contactName: null,
            stage: 'contacted', followUpOn: null, lastActivityAt: null, portalStage: null, active: true, emails: [], people: [], possibleDuplicateOf: null },
        ] });
      }
      if (String(url) !== '/api/admin/crm/today') return json(404, { error: 'not_found' });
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
    const order = w.findAll('.ranked > li strong').map((x) => x.text());
    expect(order).toEqual(['Long overdue', 'Due today', 'Add the signing link']);
    expect(w.get('.ranked').text()).toContain('Open record');
    expect(w.text()).toContain('Good');
    expect(w.get('.ranked').text()).not.toContain('Plan the week');
    const web = w.get('section[aria-labelledby="web"]').text();
    expect(web).toContain('Harbor Health');
    expect(web).toContain('Casey M. · Contact form');
    expect(web).not.toContain('Old lead');
  });
});
