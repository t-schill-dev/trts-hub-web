import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import AutomationsView from '../views/admin/AutomationsView.vue';
import DoNotContact from '../components/DoNotContact.vue';
import { resultLine, ruleSentence } from '../lib/automationWords';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const rule = (n: number, over: Record<string, unknown> = {}) => ({
  id: ID(n), name: `Rule ${n}`, enabled: false, trigger: 'proposal_sent', triggerStage: null, waitDays: 5, condLifecycle: null, condStage: null,
  condSource: null, condTag: null, action: 'send_email', templateId: ID(100), templateName: 'Check-in email', taskTitle: null, timingKey: null, lastRunAt: null, ...over,
});
const tpl = { id: ID(100), name: 'Check-in email', subject: 'Checking in', body: 'Hello {firstName},\n\nHow are you?\n\n{ownerName}', usedBy: 1 };
const screen = (over: Record<string, unknown> = {}) => ({ paused: false, lostKeepDays: 5, rules: [rule(1)], templates: [tpl], log: [], ...over });
type Call = { method: string; path: string; body: any };
let calls: Call[];
let state: ReturnType<typeof screen>;
function mockApi(extra: Record<string, (b: any) => Promise<Response>> = {}) {
  calls = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const method = init?.method ?? 'GET';
    const path = String(url);
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body });
    const h = extra[`${method} ${path}`];
    if (h) return h(body);
    if (method === 'GET' && path === '/api/admin/automations') return json(200, state);
    return json(404, { error: 'not_found' });
  });
}
const mountView = async () => {
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/admin/settings', name: 'admin-settings', component: { template: '<div />' } },
    { path: '/admin/settings/follow-up-timing', name: 'admin-follow-up-timing', component: { template: '<div />' } },
    { path: '/admin/records/:id', name: 'organization', component: { template: '<div />' } },
  ] });
  const w = mount(AutomationsView, { global: { plugins: [router] }, attachTo: document.body });
  await flushPromises();
  return w;
};
beforeEach(() => {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'o@trts.example', needsSecondStep: false, staffRole: 'owner' };
  state = screen();
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('rules as sentences', () => {
  it('reads a rule as one sentence, with conditions, the wait and the action', () => {
    expect(ruleSentence(rule(1) as never)).toBe('When a proposal is sent. Then wait 5 days, and send the email "Check-in email".');
    expect(ruleSentence(rule(2, { trigger: 'call_booked', waitDays: 1 }) as never)).toContain('Then wait 1 day after the call');
    expect(ruleSentence(rule(3, { trigger: 'lead_stage', triggerStage: 'won', condLifecycle: 'lead', condTag: 'Health', condSource: 'referral', waitDays: 0, action: 'create_task', taskTitle: 'Call them' }) as never))
      .toBe('When a lead moves to a stage: Won, and the contact is a lead and the source is "referral" and the tag is "Health". Then right away, and create the task "Call them" on Today.');
    // A condition that repeats the trigger is dropped; an empty task title says so.
    expect(ruleSentence(rule(5, { trigger: 'lead_stage', triggerStage: 'to_contact', condLifecycle: 'lead', condStage: 'to_contact', action: 'create_task', taskTitle: null, waitDays: 0 }) as never))
      .toBe('When a lead moves to a stage: New. Then right away, and create the task (no task text) on Today.');
    expect(ruleSentence(rule(4, { action: 'notify_owner', waitDays: 0 }) as never)).toBe('When a proposal is sent. Then right away, and tell me (bell and email).');
  });
  it('groups the screen into Rules, Emails, Settings and Run log tabs (Rules first), and disables Remove for an email that is in use', async () => {
    mockApi({});
    const w = await mountView();
    const tabs = w.findAll('[role="tab"]');
    expect(tabs.map((t) => t.text())).toEqual(['Rules 1', 'Emails 1', 'Settings', 'Run log']);
    expect(tabs[0]!.attributes('aria-selected')).toBe('true');
    await tabs[1]!.trigger('click');
    expect(w.get('[role="tabpanel"][aria-labelledby="auto-emails-h"]').attributes('style') ?? '').not.toContain('display: none');
    expect(w.get('.auto-used').text()).toContain('Rule 1');
    const remove = w.findAll('button').find((b) => b.text().startsWith('Remove') && b.text().includes('Check-in email'));
    expect(remove?.attributes('disabled')).toBeDefined();
    expect(remove?.attributes('title')).toBe('A rule uses this email. Change the rule first.');
  });
  it('writes the run log result in words, with the reason for a skip', () => {
    expect(resultLine({ result: 'sent', reason: null })).toBe('Email sent');
    expect(resultLine({ result: 'skipped', reason: 'do_not_contact' })).toBe('Skipped: the contact is marked do not contact');
    expect(resultLine({ result: 'skipped', reason: 'something_new' })).toBe('Skipped: a safety rule');
  });
  it('uses no em dash and never the word rejected in its words', async () => {
    const src = (await import('../lib/automationWords.ts?raw')).default + (await import('../views/admin/AutomationsView.vue?raw')).default + (await import('../components/AutomationRuleForm.vue?raw')).default;
    expect(src.includes('—')).toBe(false);
    expect(/rejected/i.test(src)).toBe(false);
  });
});

describe('the Automations screen (owner)', () => {
  it('lists rules as sentences with an On/Off switch in words, the emails and the run log', async () => {
    state = screen({
      rules: [rule(1, { enabled: true, lastRunAt: '2026-12-02T15:00:00Z' }), rule(2, { trigger: 'project_closed', waitDays: 7 })],
      log: [{ id: 2, ruleName: 'Rule 1', organizationId: ID(7), contact: 'Harbor Health', trigger: 'proposal_sent', action: 'send_email', result: 'skipped', reason: 'do_not_contact', at: '2026-12-02T15:00:00Z' },
            { id: 1, ruleName: 'Rule 1', organizationId: ID(8), contact: 'Pine Camp', trigger: 'proposal_sent', action: 'send_email', result: 'sent', reason: null, at: '2026-12-01T15:00:00Z' }],
    });
    mockApi();
    const w = await mountView();
    expect(w.text()).toContain('Rule 1');
    expect(w.text()).toContain('When a proposal is sent');
    const switches = w.findAll('input[role="switch"]');
    expect(switches).toHaveLength(2);
    expect((switches[0]!.element as HTMLInputElement).checked).toBe(true);
    expect(w.findAll('.auto-switch').map((x) => x.text())).toEqual(['OnRule 1', 'OffRule 2']);
    expect(w.text()).toContain('Check-in email');
    expect(w.text()).toContain('Skipped: the contact is marked do not contact');
    expect(w.text()).toContain('Email sent');
    expect(w.text()).toContain('Harbor Health');
  });

  it('shows an empty state when there are no rules and no log', async () => {
    state = screen({ rules: [], templates: [], log: [] });
    mockApi();
    const w = await mountView();
    expect(w.text()).toContain('No rules yet.');
    expect(w.text()).toContain('No emails yet.');
    expect(w.text()).toContain('Nothing has run yet.');
  });

  it('shows rules as sentence rows: the name, "When X, then Y", the switch and a three-dot menu (Edit, Delete)', async () => {
    mockApi();
    const w = await mountView();
    const row = w.findAll('li.auto-rule')[0]!;
    expect(row.text()).toContain('Rule 1');
    expect(row.get('.auto-sentence').text()).toBe('When a proposal is sent. Then wait 5 days, and send the email "Check-in email".');
    expect(row.text()).toContain('Last ran: not yet');
    const buttons = row.findAll('.auto-actions button').map((b) => b.classes().filter((c) => ['secondary', 'danger'].includes(c))[0]);
    expect(buttons).toEqual(['secondary']);
    expect(row.find('.auto-actions input[role="switch"]').exists()).toBe(true);
    expect(row.findAll('.row-menu-list button')).toHaveLength(0);
    await row.get('.row-menu button').trigger('click');
    expect(row.findAll('.row-menu-list button').map((b) => b.text())).toEqual(['Edit', 'Delete']);
  });

  it('asks before switching an email rule on, and leaves it off when you say no', async () => {
    mockApi({});
    const w = await mountView();
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await w.get('input[role="switch"]').setValue(true);
    await flushPromises();
    expect(ask).toHaveBeenCalledOnce();
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
    expect((w.get('input[role="switch"]').element as HTMLInputElement).checked).toBe(false);
    ask.mockRestore();
  });

  it('switches a rule on and says so', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    mockApi({ 'POST /api/admin/automations/rules/00000000-0000-4000-8000-000000000001/enabled': () => json(200, screen({ rules: [rule(1, { enabled: true })] })) });
    const w = await mountView();
    await w.get('input[role="switch"]').setValue(true);
    await flushPromises();
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ enabled: true });
    expect(w.text()).toContain('"Rule 1" is On.');
    expect(w.get('.auto-switch').text()).toContain('On');
  });

  it('pauses everything and resumes', async () => {
    mockApi({ 'POST /api/admin/automations/paused': (b) => json(200, screen({ paused: b.paused })) });
    const w = await mountView();
    expect(w.get('.auto-pause').text()).toContain('Running');
    await w.findAll('button').find((b) => b.text() === 'Pause all')!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ paused: true });
    expect(w.get('.auto-pause').text()).toContain('Paused');
    expect(w.text()).toContain('All automations are paused');
    expect(w.findAll('button').some((b) => b.text() === 'Resume')).toBe(true);
  });

  it('builds a rule from dropdowns, shows the sentence as it goes, and saves it Off', async () => {
    mockApi({ 'POST /api/admin/automations/rules': (b) => json(201, screen({ rules: [rule(1), rule(2, { name: b.name, trigger: b.trigger, waitDays: b.waitDays, enabled: false })] })) });
    const w = await mountView();
    await w.findAll('button').find((b) => b.text() === 'New rule')!.trigger('click');
    await w.get('#auto-name').setValue('Thank them');
    await w.get('#auto-trigger').setValue('call_booked');
    await w.get('#auto-wait').setValue(2);
    await w.get('#auto-tag').setValue('Health');
    expect(w.get('.auto-preview').text()).toContain('When a discovery call is booked, and the tag is "Health"');
    expect(w.get('.auto-preview').text()).toContain('wait 2 days after the call');
    await w.get('form.auto-form').trigger('submit');
    await flushPromises();
    const post = calls.find((c) => c.method === 'POST')!;
    expect(post.body).toMatchObject({ name: 'Thank them', trigger: 'call_booked', waitDays: 2, condTag: 'Health', action: 'send_email', templateId: ID(100) });
    expect(w.text()).toContain('Rule added. It is Off until you switch it on.');
    expect(w.find('form.auto-form').exists()).toBe(false);
  });

  it('stops on a missing name, a task with no title, and a wait outside 0 to 60, with a plain message', async () => {
    mockApi();
    const w = await mountView();
    await w.findAll('button').find((b) => b.text() === 'New rule')!.trigger('click');
    await w.get('form.auto-form').trigger('submit');
    expect(w.get('form.auto-form [role="alert"]').text()).toContain('Give the rule a name');
    await w.get('#auto-name').setValue('x');
    await w.get('#auto-action').setValue('create_task');
    await w.get('form.auto-form').trigger('submit');
    expect(w.get('form.auto-form [role="alert"]').text()).toContain('Say what the task is');
    await w.get('#auto-task').setValue('Call them');
    await w.get('#auto-wait').setValue(99);
    await w.get('form.auto-form').trigger('submit');
    expect(w.get('form.auto-form [role="alert"]').text()).toContain('0 to 60');
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('edits an email and removes a rule after asking; a rule that uses an email blocks removing it', async () => {
    mockApi({
      'PUT /api/admin/automations/templates/00000000-0000-4000-8000-000000000100': (b) => json(200, screen({ templates: [{ ...tpl, subject: b.subject }] })),
      'DELETE /api/admin/automations/rules/00000000-0000-4000-8000-000000000001': () => json(200, screen({ rules: [] })),
    });
    const w = await mountView();
    await w.findAll('button').find((b) => b.text().startsWith('Edit') && b.text().includes('Check-in email'))!.trigger('click');
    await w.get('#auto-tpl-subject').setValue('A softer subject');
    await w.get('form.auto-form').trigger('submit');
    await flushPromises();
    expect(calls.find((c) => c.method === 'PUT')!.body).toMatchObject({ subject: 'A softer subject', name: 'Check-in email' });
    expect(w.text()).toContain('Email saved.');
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await w.findAll('button').find((b) => b.text().startsWith('More for Rule 1'))!.trigger('click');
    await w.findAll('.row-menu-list button').find((b) => b.text() === 'Delete')!.trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.method === 'DELETE')).toBe(true);
    expect(w.text()).toContain('No rules yet.');
  });

  it('says plainly when something fails', async () => {
    mockApi({ 'POST /api/admin/automations/paused': () => json(500, { error: 'server_error' }) });
    const w = await mountView();
    await w.findAll('button').find((b) => b.text() === 'Pause all')!.trigger('click');
    await flushPromises();
    expect(w.get('[role="alert"]').text()).toContain('Something went wrong on our side');
  });
});

describe('the Automations screen (assistant)', () => {
  it('can read everything but has no switch, no pause, no New rule, no Edit or Remove', async () => {
    useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' };
    state = screen({ rules: [rule(1, { enabled: true })] });
    mockApi();
    const w = await mountView();
    expect(w.text()).toContain('Only the owner can change it');
    expect(w.text()).toContain('When a proposal is sent');
    expect(w.find('input[role="switch"]').exists()).toBe(false);
    expect(w.findAll('.auto-actions .tag').map((t) => t.text())).toEqual(['On']);
    const labels = w.findAll('button').map((b) => b.text());
    for (const gone of ['New rule', 'New email', 'Pause all', 'Resume']) expect(labels).not.toContain(gone);
    expect(labels.some((l) => l.startsWith('Edit') || l.startsWith('Remove'))).toBe(false);
  });
});

describe('the do not contact mark on a contact', () => {
  it('shows the state in words, and the owner can switch it on', async () => {
    let on = false;
    calls = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
      calls.push({ method: init?.method ?? 'GET', path: String(url), body: init?.body ? JSON.parse(String(init.body)) : undefined });
      if (init?.method === 'POST') on = JSON.parse(String(init.body)).value;
      return json(200, { doNotContact: on });
    });
    const w = mount(DoNotContact, { props: { organizationId: ID(7) } });
    await flushPromises();
    expect(w.text()).toContain('Emails allowed');
    await w.get('#dnc-box').setValue(true);
    await flushPromises();
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ value: true });
    expect(w.text()).toContain('Do not contact');
    expect(w.text()).toContain('No automation will email this contact.');
  });
  it('the assistant sees the state but has no box', async () => {
    useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' };
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(200, { doNotContact: true }));
    const w = mount(DoNotContact, { props: { organizationId: ID(7) } });
    await flushPromises();
    expect(w.text()).toContain('Do not contact');
    expect(w.find('#dnc-box').exists()).toBe(false);
  });
  it('shows nothing when the mark cannot be read', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(404, { error: 'not_found' }));
    const w = mount(DoNotContact, { props: { organizationId: ID(7) } });
    await flushPromises();
    expect(w.find('section').exists()).toBe(false);
  });
});

describe('new triggers and actions in words', () => {
  it('reads the four new triggers and the two project actions as sentences', () => {
    expect(ruleSentence(rule(1, { trigger: 'file_uploaded', waitDays: 0, action: 'notify_owner' }) as never)).toBe('When a client uploads a file. Then right away, and tell me (bell and email).');
    expect(ruleSentence(rule(1, { trigger: 'client_message', waitDays: 0, action: 'create_task', taskTitle: 'Reply' }) as never)).toBe('When a client sends a message. Then right away, and create the task "Reply" on Today.');
    expect(ruleSentence(rule(1, { trigger: 'step_overdue', waitDays: 2 }) as never)).toBe('When a step waiting on a client passes its date. Then wait 2 days, and send the email "Check-in email".');
    expect(ruleSentence(rule(1, { trigger: 'stage_completed', waitDays: 0, action: 'change_stage' }) as never)).toBe('When a project stage is completed (all its steps are done). Then right away, and move the project to the Project stage.');
    expect(ruleSentence({ ...rule(1, { trigger: 'stage_completed', waitDays: 0, action: 'add_steps_from_template' }), actionTemplateName: 'Course build' } as never)).toContain('add the steps from "Course build"');
    expect(resultLine({ result: 'skipped', reason: 'steps_open' })).toBe('Skipped: the project still has steps to finish');
    expect(resultLine({ result: 'failed', reason: 'not_available' })).toBe('Failed: adding steps from a list is not switched on yet');
    expect(resultLine({ result: 'stage_changed', reason: null })).toBe('Project moved to the next stage');
  });
});

describe('Start from a recipe', () => {
  const nudgeTpl = { id: ID(101), name: 'Gentle nudge about a waiting step', subject: 'A step is ready', body: 'Hello', usedBy: 0 };
  const timing = { key: 'step_nudge', label: 'A step is waiting on the client', what: 'x', days: 2, factoryDays: 2, forRules: true, custom: false, rules: [] };
  const recipeCards = (w: Awaited<ReturnType<typeof mountView>>) => w.findAll('.recipe-card');
  const mockTimings = (extra: Record<string, (b: any) => Promise<Response>> = {}) =>
    mockApi({ 'GET /api/admin/follow-up-timing': () => json(200, { timings: [timing], overrides: [] }), ...extra });

  it('shows seven recipe cards to the owner, each a button; the assistant does not see them', async () => {
    mockTimings();
    const w = await mountView();
    expect(recipeCards(w)).toHaveLength(7);
    expect(recipeCards(w).map((c) => c.get('h3').text())).toContain('A gentle nudge for a waiting step');
    expect(w.get('#auto-recipes-h').text()).toBe('Start from a recipe');
    w.unmount();
    useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' };
    mockTimings();
    const a = await mountView();
    expect(a.find('#auto-recipes-h').exists()).toBe(false);
  });

  it('a recipe fills the new-rule form and saves nothing until the owner presses Save; the rule then starts Off', async () => {
    state = screen({ templates: [tpl, nudgeTpl] });
    mockTimings({ 'POST /api/admin/automations/rules': () => json(201, state) });
    const w = await mountView();
    const card = recipeCards(w).find((c) => c.text().includes('gentle nudge'))!;
    await card.get('button').trigger('click');
    await flushPromises();
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
    expect((w.get('#auto-name').element as HTMLInputElement).value).toBe('Gentle nudge about a waiting step');
    expect((w.get('#auto-trigger').element as HTMLSelectElement).value).toBe('step_overdue');
    expect((w.get('#auto-template').element as HTMLSelectElement).value).toBe(ID(101));
    expect(w.get('.auto-preview').text()).toContain('When a step waiting on a client passes its date. Then wait 2 days');
    expect(w.text()).toContain('A step is nudged once');
    expect(w.find('#auto-recipes-h').exists()).toBe(false); // the form is open: the recipes step aside
    await w.get('form.auto-form').trigger('submit');
    await flushPromises();
    const post = calls.find((c) => c.method === 'POST' && c.path === '/api/admin/automations/rules')!;
    expect(post.body).toMatchObject({ name: 'Gentle nudge about a waiting step', trigger: 'step_overdue', action: 'send_email', templateId: ID(101), timingKey: 'step_nudge' });
    expect(post.body.enabled).toBeUndefined();
  });

  it('the staff recipe for a step past its date tells only the owner: no email to choose, nothing sent until Save, then Off', async () => {
    mockTimings({ 'POST /api/admin/automations/rules': () => json(201, state) });
    const w = await mountView();
    const card = recipeCards(w).find((c) => c.text().includes('Tell me when a client step has passed its date'))!;
    expect(card.text()).toContain('Nothing goes to the client');
    await card.get('button').trigger('click');
    await flushPromises();
    expect((w.get('#auto-trigger').element as HTMLSelectElement).value).toBe('step_overdue');
    expect(w.get('.auto-preview').text()).toContain('tell me (bell and email)');
    await w.get('form.auto-form').trigger('submit');
    await flushPromises();
    const post = calls.find((c) => c.method === 'POST' && c.path === '/api/admin/automations/rules')!;
    expect(post.body).toMatchObject({ trigger: 'step_overdue', action: 'notify_owner', timingKey: 'step_nudge', templateId: null });
    expect(post.body.enabled).toBeUndefined();
  });

  it('the stage recipe asks for no extra choices and sends the Project stage', async () => {
    mockTimings({ 'POST /api/admin/automations/rules': () => json(201, state) });
    const w = await mountView();
    await recipeCards(w).find((c) => c.text().includes('Start the next stage'))!.get('button').trigger('click');
    await flushPromises();
    expect(w.get('.auto-preview').text()).toContain('move the project to the Project stage');
    await w.get('form.auto-form').trigger('submit');
    await flushPromises();
    const post = calls.find((c) => c.method === 'POST' && c.path === '/api/admin/automations/rules')!;
    expect(post.body).toMatchObject({ trigger: 'stage_completed', action: 'change_stage', actionConfig: { phase: 'project' } });
  });

  it('a recipe whose email is missing asks the owner to pick one instead of guessing', async () => {
    mockTimings();
    const w = await mountView();
    await recipeCards(w).find((c) => c.text().includes('gentle nudge'))!.get('button').trigger('click');
    await flushPromises();
    await w.get('form.auto-form').trigger('submit');
    await flushPromises();
    expect(w.text()).toContain('Choose which email to send');
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  });
});

describe('daily brief setting', () => {
  const brief = (emailOn: boolean) => ({ emailOn, brief: { waitingOnYou: { tasks: { count: 0, items: [] }, steps: { count: 0, items: [] }, followUps: { count: 0, items: [] }, messages: { count: 0, items: [] } }, waitingOnClients: { steps: { count: 0, items: [] }, reviews: { count: 0, items: [] } }, dueSoon: { steps: { count: 0, items: [] }, calls: { count: 0, items: [] } } } });
  it('is Off by default, the owner switches it, and the assistant only reads it', async () => {
    let on = false;
    mockApi({
      'GET /api/admin/daily-brief': () => json(200, brief(on)),
      'POST /api/admin/daily-brief': (b) => { on = b.emailOn; return json(200, brief(on)); },
    });
    const w = await mountView();
    const sw = w.get('#auto-brief-on');
    expect((sw.element as HTMLInputElement).checked).toBe(false);
    await sw.setValue(true);
    await flushPromises();
    expect(calls.find((c) => c.method === 'POST' && c.path === '/api/admin/daily-brief')!.body).toEqual({ emailOn: true });
    expect(w.get('[role="status"]').text()).toContain('emailed to you');
    expect((w.get('#auto-brief-on').element as HTMLInputElement).checked).toBe(true);
    w.unmount();
    useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' };
    mockApi({ 'GET /api/admin/daily-brief': () => json(200, brief(true)) });
    const a = await mountView();
    expect(a.find('#auto-brief-on').exists()).toBe(false);
    expect(a.get('#auto-brief-h').element.parentElement!.textContent).toContain('On');
  });
});

describe('failed job email setting', () => {
  const flags = (emailOn: boolean) => ({ emailOn, flags: [] });
  it('is shown to everyone, switched by the owner only, and says it goes to the owner and never a client', async () => {
    let on = true;
    mockApi({
      'GET /api/admin/job-flags': () => json(200, flags(on)),
      'POST /api/admin/job-flags/email': (b) => { on = b.emailOn; return json(200, flags(on)); },
    });
    const w = await mountView();
    expect(w.get('#auto-jobs-h').element.parentElement!.textContent).toContain('never to a client');
    const sw = w.get('#auto-jobs-on');
    expect((sw.element as HTMLInputElement).checked).toBe(true);
    await sw.setValue(false);
    await flushPromises();
    expect(calls.find((c) => c.method === 'POST' && c.path === '/api/admin/job-flags/email')!.body).toEqual({ emailOn: false });
    expect(w.get('[role="status"]').text()).toContain('Failed jobs still show on Today');
    w.unmount();
    useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' };
    mockApi({ 'GET /api/admin/job-flags': () => json(200, flags(true)) });
    const a = await mountView();
    expect(a.find('#auto-jobs-on').exists()).toBe(false);
  });
});
