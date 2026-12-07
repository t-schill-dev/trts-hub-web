import { flushPromises, mount } from '@vue/test-utils';
import axe from 'axe-core';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import AutomationsView from '../views/admin/AutomationsView.vue';
import ContactFollowUp from '../components/ContactFollowUp.vue';
import FollowUpTimingView from '../views/admin/FollowUpTimingView.vue';
import { resultLine, ruleSentence, whenWords } from '../lib/automationWords';
import { dayWords } from '../lib/followUpWords';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ORG = ID(7);
const timing = (key: string, label: string, days: number, over: Record<string, unknown> = {}) => ({ key, label, what: 'Something happens', days, factoryDays: days, rules: [], ...over });
const screen = (over: Record<string, unknown> = {}) => ({
  timings: [
    timing('proposal_checkin', 'Proposal sent, stage has not changed', 5, { rules: [{ id: ID(1), name: 'Follow up after a proposal is sent', enabled: false }] }),
    timing('call_rebook', 'Call cancelled or marked as missed', 1, { days: 2, factoryDays: 1 }),
    timing('quiet_lead', 'New, Contacted or Call booked, quiet', 21),
  ],
  overrides: [{ organizationId: ORG, contact: 'Harbor Health', key: 'proposal_checkin', label: 'Proposal sent, stage has not changed', days: null, defaultDays: 5, setAt: '2026-12-07T15:00:00Z' }],
  ...over,
});
const moment = (key: string, label: string, defaultDays: number, over: Record<string, unknown> = {}) => ({ key, label, what: 'Something happens', defaultDays, custom: false, days: defaultDays, none: false, ...over });
const card = (over: Record<string, unknown> = {}) => ({
  moments: [moment('proposal_checkin', 'Proposal sent, stage has not changed', 5), moment('call_rebook', 'Call cancelled or marked as missed', 1)],
  ...over,
});
type Call = { method: string; path: string; body: any };
let calls: Call[];
function mockApi(routes: Record<string, (b: any) => Promise<Response>>) {
  calls = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const method = init?.method ?? 'GET';
    const path = String(url);
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body });
    return routes[`${method} ${path}`]?.(body) ?? json(404, { error: 'not_found' });
  });
}
const router = () => createRouter({ history: createMemoryHistory(), routes: [
  { path: '/admin/settings', name: 'admin-settings', component: { template: '<div />' } },
  { path: '/admin/settings/follow-up-timing', name: 'admin-follow-up-timing', component: { template: '<div />' } },
  { path: '/admin/settings/automations', name: 'admin-automations', component: { template: '<div />' } },
  { path: '/admin/records/:id', name: 'admin-contact', component: { template: '<div />' } },
] });
// The visually hidden part of a button name starts with a space that the test text drops, so compare without spaces.
const flat = (t: string) => t.replace(/\s/g, '');
const button = (w: ReturnType<typeof mount>, text: string) => w.findAll('button').find((b) => flat(b.text()).startsWith(flat(text)));
const noViolations = async (el: Element) => {
  const r = await axe.run(el as HTMLElement, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
};
beforeEach(() => {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'o@trts.example', needsSecondStep: false, staffRole: 'owner' };
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('wording', () => {
  it('reads the new moments as sentences and words', () => {
    const base = { triggerStage: null, waitDays: 1, condLifecycle: null, condStage: null, condSource: null, condTag: null, action: 'send_email', templateName: 'Rebooking', taskTitle: null } as const;
    expect(ruleSentence({ ...base, trigger: 'call_cancelled' } as never)).toBe('When a call is cancelled. Then wait 1 day, and send the email "Rebooking".');
    expect(ruleSentence({ ...base, trigger: 'deal_quiet', triggerStage: 'in_conversation', waitDays: 0, action: 'create_task', taskTitle: 'Follow up with {organization}' } as never))
      .toBe('When a deal goes quiet: Qualified. Then right away, and create the task "Follow up with {organization}" on Today.');
    expect(whenWords({ ...base, trigger: 'deal_quiet', triggerStage: 'proposal_sent' } as never)).toBe('A deal goes quiet: Proposal sent');
    expect(whenWords({ ...base, trigger: 'call_missed' } as never)).toBe('You mark a call as missed');
    expect(resultLine({ result: 'skipped', reason: 'stage_changed' })).toBe('Skipped: the deal is no longer in that stage');
    expect(resultLine({ result: 'skipped', reason: 'no_follow_up' })).toBe('Skipped: this contact is set to no follow-up for this');
    expect(resultLine({ result: 'skipped', reason: 'already_rebooked' })).toBe('Skipped: they have booked a new call');
    expect([0, 1, 14].map(dayWords)).toEqual(['right away', '1 day', '14 days']);
  });
  it('uses no em dash in the new screens', async () => {
    const src = (await import('../views/admin/FollowUpTimingView.vue?raw')).default + (await import('../components/ContactFollowUp.vue?raw')).default + (await import('../lib/followUpWords.ts?raw')).default;
    expect(src.includes('—')).toBe(false);
  });
});

describe('Settings > Follow-up timing', () => {
  const mountView = async () => {
    const w = mount(FollowUpTimingView, { global: { plugins: [router()] }, attachTo: document.body });
    await flushPromises();
    return w;
  };

  it('lists each moment with its days and rules, and the contacts with their own timing, in words', async () => {
    mockApi({ 'GET /api/admin/follow-up-timing': () => json(200, screen()) });
    const w = await mountView();
    expect(w.findAll('h2').map((h) => h.text())).toEqual(['Default timing', 'Contacts with their own timing']);
    expect(w.text()).toContain('Follow up after a proposal is sent');
    expect(w.text()).toContain('The quiet-leads list');
    expect(w.text()).toContain('Harbor Health');
    expect(w.text()).toContain('No follow-up');
    expect((w.get('#fut-days-call_rebook').element as HTMLInputElement).value).toBe('2');
    expect(button(w, 'Standard: 1 day')?.attributes('disabled')).toBeUndefined();
    expect(button(w, 'Standard: 5 days')?.attributes('disabled')).toBeDefined();
    await noViolations(w.element);
    w.unmount();
  });

  it('the owner changes a default: Save is on only after a change, and the number goes to the API', async () => {
    mockApi({
      'GET /api/admin/follow-up-timing': () => json(200, screen()),
      'PUT /api/admin/follow-up-timing/proposal_checkin': () => json(200, screen({ timings: [timing('proposal_checkin', 'Proposal sent, stage has not changed', 3, { factoryDays: 5 }), timing('quiet_lead', 'x', 21)] })),
    });
    const w = await mountView();
    expect(button(w, 'Save Proposal')?.attributes('disabled')).toBeDefined();
    await w.get('#fut-days-proposal_checkin').setValue('3');
    await button(w, 'Save Proposal')!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.method === 'PUT')).toMatchObject({ path: '/api/admin/follow-up-timing/proposal_checkin', body: { days: 3 } });
    expect(w.text()).toContain('now waits 3 days');
    w.unmount();
  });

  it('refuses a number outside 0 to 60 without calling the API', async () => {
    mockApi({ 'GET /api/admin/follow-up-timing': () => json(200, screen()) });
    const w = await mountView();
    await w.get('#fut-days-proposal_checkin').setValue('61');
    await button(w, 'Save Proposal')!.trigger('click');
    await flushPromises();
    expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(0);
    expect(w.get('[role="alert"]').text()).toContain('0 to 60');
    w.unmount();
  });

  it('puts a default back to its standard number, and a contact back to the default', async () => {
    mockApi({
      'GET /api/admin/follow-up-timing': () => json(200, screen()),
      'POST /api/admin/follow-up-timing/call_rebook/reset': () => json(200, screen()),
      [`DELETE /api/admin/clients/${ORG}/follow-up/proposal_checkin`]: () => json(200, card()),
    });
    const w = await mountView();
    await button(w, 'Standard: 1 day')!.trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.method === 'POST' && c.path.endsWith('/call_rebook/reset'))).toBe(true);
    await button(w, 'Use default')!.trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.method === 'DELETE' && c.path === `/api/admin/clients/${ORG}/follow-up/proposal_checkin`)).toBe(true);
    expect(w.text()).toContain('Harbor Health now uses the default');
    w.unmount();
  });

  it('"Reset all to default" asks first and says it cannot be undone', async () => {
    mockApi({ 'GET /api/admin/follow-up-timing': () => json(200, screen()), 'POST /api/admin/follow-up-timing/reset-all-contacts': () => json(200, screen({ overrides: [] })) });
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const w = await mountView();
    await button(w, 'Reset all to default')!.trigger('click');
    expect(ask.mock.calls[0]![0]).toContain('cannot be brought back');
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    ask.mockReturnValue(true);
    await button(w, 'Reset all to default')!.trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.method === 'POST' && c.path.endsWith('/reset-all-contacts'))).toBe(true);
    expect(w.text()).toContain('No contact has their own timing');
    w.unmount();
  });

  it('the assistant can read it and change nothing', async () => {
    useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' };
    mockApi({ 'GET /api/admin/follow-up-timing': () => json(200, screen()) });
    const w = await mountView();
    expect(w.text()).toContain('Only the owner can change it');
    expect(w.findAll('input')).toHaveLength(0);
    expect(w.findAll('button')).toHaveLength(0);
    expect(w.text()).toContain('2 days');
    w.unmount();
  });
});

describe('the contact card', () => {
  const mountCard = async () => {
    const w = mount(ContactFollowUp, { props: { organizationId: ORG }, global: { plugins: [router()] }, attachTo: document.body });
    await flushPromises();
    return w;
  };
  const url = `/api/admin/clients/${ORG}/follow-up`;

  it('shows the default, their own number and no follow-up in words', async () => {
    mockApi({ [`GET ${url}`]: () => json(200, card({ moments: [moment('proposal_checkin', 'Proposal sent, stage has not changed', 5, { custom: true, days: 3 }), moment('call_rebook', 'Call cancelled or marked as missed', 1, { custom: true, days: null, none: true }), moment('review_request', 'Project closed: review request', 7)] })) });
    const w = await mountCard();
    expect(w.get('summary').text()).toContain('Has their own timing');
    expect(w.findAll('.tag').map((t) => t.text())).toEqual(['Their own: 3 days', 'No follow-up', 'Default: 7 days']);
    await noViolations(w.element);
    w.unmount();
  });

  it('the owner sets days, chooses no follow-up and goes back to the default', async () => {
    mockApi({
      [`GET ${url}`]: () => json(200, card()),
      [`PUT ${url}/proposal_checkin`]: () => json(200, card({ moments: [moment('proposal_checkin', 'Proposal sent, stage has not changed', 5, { custom: true, days: 3 }), moment('call_rebook', 'Call cancelled or marked as missed', 1)] })),
      [`PUT ${url}/call_rebook`]: () => json(200, card({ moments: [moment('proposal_checkin', 'Proposal sent, stage has not changed', 5, { custom: true, days: 3 }), moment('call_rebook', 'Call cancelled or marked as missed', 1, { custom: true, days: null, none: true })] })),
      [`DELETE ${url}/proposal_checkin`]: () => json(200, card()),
    });
    const w = await mountCard();
    await w.get('#fu-proposal_checkin').setValue('3');
    await button(w, 'Set days for Proposal')!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.method === 'PUT')).toMatchObject({ path: `${url}/proposal_checkin`, body: { mode: 'custom', days: 3 } });
    await button(w, 'No follow-up for Call')!.trigger('click');
    await flushPromises();
    expect(calls.filter((c) => c.method === 'PUT')[1]).toMatchObject({ path: `${url}/call_rebook`, body: { mode: 'none' } });
    await button(w, 'Use default for Proposal')!.trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.method === 'DELETE' && c.path === `${url}/proposal_checkin`)).toBe(true);
    w.unmount();
  });

  it('"Call missed" tells the API and says what happens next', async () => {
    mockApi({ [`GET ${url}`]: () => json(200, card()), [`POST /api/admin/clients/${ORG}/call-missed`]: () => json(200, { ok: true }) });
    const w = await mountCard();
    await button(w, 'Call missed')!.trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.method === 'POST' && c.path.endsWith('/call-missed'))).toBe(true);
    expect(w.get('[role="status"]').text()).toContain('Marked as a missed call');
    w.unmount();
  });

  it('the assistant sees the timing but has no buttons', async () => {
    useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' };
    mockApi({ [`GET ${url}`]: () => json(200, card()) });
    const w = await mountCard();
    expect(w.text()).toContain('Default: 5 days');
    expect(w.findAll('button')).toHaveLength(0);
    w.unmount();
  });
});

describe('the rule form for a rule that follows the timing list', () => {
  it('shows the moment and the wait as fixed, with a link to Follow-up timing', async () => {
    const rule = { id: ID(1), name: 'Follow up after a proposal is sent', enabled: false, trigger: 'proposal_sent', triggerStage: null, waitDays: 5, condLifecycle: null, condStage: 'proposal_sent', condSource: null, condTag: null, action: 'send_email', templateId: ID(100), templateName: 'Check-in', taskTitle: null, timingKey: 'proposal_checkin', lastRunAt: null };
    mockApi({ 'GET /api/admin/automations': () => json(200, { paused: false, rules: [rule], templates: [{ id: ID(100), name: 'Check-in', subject: 's', body: 'b', usedBy: 1 }], log: [] }) });
    const w = mount(AutomationsView, { global: { plugins: [router()] }, attachTo: document.body });
    await flushPromises();
    expect(w.text()).toContain('Timing: Follow-up timing');
    await button(w, 'Edit')!.trigger('click');
    await flushPromises();
    expect(w.get('#auto-trigger').attributes('disabled')).toBeDefined();
    expect(w.get('#auto-wait').attributes('disabled')).toBeDefined();
    expect(w.text()).toContain('The wait is 5 days, set in Follow-up timing');
    w.unmount();
  });
});
