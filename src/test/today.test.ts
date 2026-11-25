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
  it('the owner sees overdue follow-ups, tasks and the add form', async () => {
    as('owner');
    const w = mount(TodayView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('1 follow-up due, 1 open task.');
    expect(w.text()).toContain('Call Jordan');
    expect(w.text()).toContain('Overdue');
    expect(w.text()).toContain('Discovery call');
    expect(w.find('#task-title').exists()).toBe(true);
    expect(w.find('input[type=checkbox]').attributes('disabled')).toBeUndefined();
  });

  it('the assistant sees the same lists and cannot change them', async () => {
    as('assistant');
    const w = mount(TodayView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('Send the proposal');
    expect(w.find('#task-title').exists()).toBe(false);
    expect(w.find('input[type=checkbox]').attributes('disabled')).toBeDefined();
  });
});

describe('Today with client steps', () => {
  it('lists onboarding steps waiting on the owner and counts them in the summary', async () => {
    as('owner');
    vi.mocked(fetch).mockImplementation(() => json(200, {
      ...data,
      clientSteps: [{ stepId: 's1', title: 'Add the signing link', dueAt: null, organizationId: ORG, organizationName: 'Harbor Health' }],
    }));
    const w = mount(TodayView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('1 client step waiting on you');
    expect(w.text()).toContain('Add the signing link');
    expect(w.text()).toContain('Harbor Health');
  });
});
