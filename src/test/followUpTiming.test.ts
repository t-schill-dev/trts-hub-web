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
const timing = (key: string, label: string, days: number, over: Record<string, unknown> = {}) => ({ key, label, what: 'Something happens', days, factoryDays: days, forRules: !key.startsWith('quiet_'), custom: false, rules: [], ...over });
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
  { path: '/admin/records/:id', name: 'organization', component: { template: '<div />' } },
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
    expect(w.findAll('h2').map((h) => h.text())).toEqual(['Follow-up timing', 'Default timing', 'Contacts with their own timing']);
    expect(w.text()).toContain('Follow up after a proposal is sent');
    expect(w.text()).toContain('The quiet-leads list');
    expect(w.text()).toContain('Harbor Health');
    expect(w.text()).toContain('No follow-up');
    expect((w.get('#fut-days-call_rebook').element as HTMLInputElement).value).toBe('2');
    expect(w.get('#fut-rec-call_rebook').text()).toBe('We recommend 1 day.');
    expect(w.get('#fut-rec-proposal_checkin').text()).toBe('We recommend 5 days.');
    expect(w.text()).not.toContain('Standard:');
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

  it('puts a contact back to the default', async () => {
    mockApi({
      'GET /api/admin/follow-up-timing': () => json(200, screen()),
      [`DELETE /api/admin/organizations/${ORG}/follow-up/proposal_checkin`]: () => json(200, card()),
    });
    const w = await mountView();
    await button(w, 'Use default')!.trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.method === 'DELETE' && c.path === `/api/admin/organizations/${ORG}/follow-up/proposal_checkin`)).toBe(true);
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
  const url = `/api/admin/organizations/${ORG}/follow-up`;

  it('shows the default, their own number and no follow-up in words', async () => {
    mockApi({ [`GET ${url}`]: () => json(200, card({ moments: [moment('proposal_checkin', 'Proposal sent, stage has not changed', 5, { custom: true, days: 3 }), moment('call_rebook', 'Call cancelled or marked as missed', 1, { custom: true, days: null, none: true }), moment('review_request', 'Project closed: review request', 7)] })) });
    const w = await mountCard();
    // called Individual follow-up on the client, because it differs from the global rules
    expect(w.get('#fu-heading').text()).toBe('Individual follow-up');
    expect(w.get('summary').text()).toContain('2 moments have their own timing');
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
    await button(w, 'Reset to default (5 days) for Proposal')!.trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.method === 'DELETE' && c.path === `${url}/proposal_checkin`)).toBe(true);
    w.unmount();
  });

  it('"Call missed" tells the API and says what happens next', async () => {
    mockApi({ [`GET ${url}`]: () => json(200, card()), [`POST /api/admin/organizations/${ORG}/call-missed`]: () => json(200, { ok: true }) });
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

describe('the rule form: each rule picks a timing from the list or its own number', () => {
  const rule = { id: ID(1), name: 'Follow up after a proposal is sent', enabled: false, trigger: 'proposal_sent', triggerStage: null, waitDays: 5, condLifecycle: null, condStage: 'proposal_sent', condSource: null, condTag: null, action: 'send_email', templateId: ID(100), templateName: 'Check-in', taskTitle: null, timingKey: 'proposal_checkin', lastRunAt: null };
  const tpl = { id: ID(100), name: 'Check-in', subject: 's', body: 'b', usedBy: 1 };
  const auto = (over: Record<string, unknown> = {}) => ({ paused: false, lostKeepDays: 5, rules: [rule], templates: [tpl], log: [], ...over });
  const open = async (extra: Record<string, (b: any) => Promise<Response>> = {}) => {
    mockApi({ 'GET /api/admin/automations': () => json(200, auto()), 'GET /api/admin/follow-up-timing': () => json(200, screen()), ...extra });
    const w = mount(AutomationsView, { global: { plugins: [router()] }, attachTo: document.body });
    await flushPromises();
    await button(w, 'More for Follow up after a proposal is sent')!.trigger('click');
    await w.findAll('.row-menu-list button').find((b) => b.text() === 'Edit')!.trigger('click');
    await flushPromises();
    return w;
  };

  it('names the timing a rule follows, and greys out the number with a reason', async () => {
    const w = await open();
    expect(w.text()).toContain('Timing: Proposal sent, stage has not changed');
    expect((w.get('#auto-wait-mode').element as HTMLSelectElement).value).toBe('t:proposal_checkin');
    expect(w.get('#auto-trigger').attributes('disabled')).toBeUndefined();
    expect(w.get('#auto-wait').attributes('disabled')).toBeDefined();
    expect((w.get('#auto-wait').element as HTMLInputElement).value).toBe('5');
    expect(w.text()).toContain('Read only. This number is set in Follow-up timing');
    const options = w.findAll('#auto-wait-mode option').map((o) => o.text());
    expect(options).toContain('Proposal sent, stage has not changed (5 days)');
    expect(options.some((o) => o.includes('New, Contacted'))).toBe(false); // a quiet row is not a wait
    w.unmount();
  });

  it('switches a rule to its own number without deleting it', async () => {
    const w = await open({ ['PUT /api/admin/automations/rules/' + ID(1)]: (b) => json(200, auto({ rules: [{ ...rule, waitDays: b.waitDays, timingKey: b.timingKey }] })) });
    await w.get('#auto-wait-mode').setValue('own');
    expect(w.get('#auto-wait').attributes('disabled')).toBeUndefined();
    expect(w.text()).toContain('This number belongs to this rule only');
    await w.get('#auto-wait').setValue('12');
    await w.get('form.auto-form').trigger('submit');
    await flushPromises();
    expect(calls.find((c) => c.method === 'PUT' && c.path.includes('/rules/'))!.body).toMatchObject({ waitDays: 12, timingKey: null });
    w.unmount();
  });

  it('adds a new timing from the rule form, then points the rule at it', async () => {
    const made = timing('own_abc123', 'Gentle nudge', 10, { custom: true });
    const w = await open({
      'POST /api/admin/follow-up-timing': () => json(200, screen({ timings: [...screen().timings, made] })),
      ['PUT /api/admin/automations/rules/' + ID(1)]: (b) => json(200, auto({ rules: [{ ...rule, waitDays: 10, timingKey: b.timingKey }] })),
    });
    await w.get('#auto-wait-mode').setValue('new');
    await w.get('#auto-new-label').setValue('Gentle nudge');
    await w.get('#auto-new-days').setValue('10');
    await w.get('form.auto-form').trigger('submit');
    await flushPromises();
    expect(calls.find((c) => c.method === 'POST' && c.path === '/api/admin/follow-up-timing')!.body).toEqual({ label: 'Gentle nudge', days: 10 });
    expect(calls.find((c) => c.method === 'PUT' && c.path.includes('/rules/'))!.body).toMatchObject({ timingKey: 'own_abc123', waitDays: 10 });
    w.unmount();
  });

  it('asks for a name before adding a timing', async () => {
    const w = await open();
    await w.get('#auto-wait-mode').setValue('new');
    await w.get('form.auto-form').trigger('submit');
    await flushPromises();
    expect(w.get('[role="alert"]').text()).toContain('Give the new timing a name');
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    w.unmount();
  });
});

describe('Settings > Follow-up timing: add and delete a timing', () => {
  const mountView = async () => {
    const w = mount(FollowUpTimingView, { global: { plugins: [router()] }, attachTo: document.body });
    await flushPromises();
    return w;
  };
  it('adds a timing, and deletes one only when no rule uses it', async () => {
    const own = timing('own_abc123', 'Gentle nudge', 10, { custom: true });
    const used = timing('own_def456', 'Used one', 4, { custom: true, rules: [{ id: ID(1), name: 'Some rule', enabled: true }] });
    mockApi({
      'GET /api/admin/follow-up-timing': () => json(200, screen({ timings: [...screen().timings, own, used] })),
      'POST /api/admin/follow-up-timing': () => json(200, screen({ timings: [...screen().timings, own, used] })),
      'DELETE /api/admin/follow-up-timing/own_abc123': () => json(200, screen({ timings: [...screen().timings, used] })),
    });
    const w = await mountView();
    expect(button(w, 'Delete Used one')?.attributes('disabled')).toBeDefined();
    expect(button(w, 'Delete Gentle nudge')?.attributes('disabled')).toBeUndefined();
    expect(button(w, 'Delete Proposal')).toBeUndefined(); // starter rows cannot be deleted
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await button(w, 'Delete Gentle nudge')!.trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.method === 'DELETE' && c.path.endsWith('/own_abc123'))).toBe(true);
    await w.get('#fut-new-label').setValue('Another');
    await w.get('#fut-new-days').setValue('6');
    await w.get('form.fut-add').trigger('submit');
    await flushPromises();
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ label: 'Another', days: 6 });
    w.unmount();
  });
});
