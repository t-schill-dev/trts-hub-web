import axe from 'axe-core';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TemplatePicker from '../components/TemplatePicker.vue';
import StageWindowsEditor from '../components/StageWindowsEditor.vue';
import StageTracker from '../components/StageTracker.vue';
import IntakeAnswers from '../components/IntakeAnswers.vue';
import ProjectTemplatesView from '../views/admin/ProjectTemplatesView.vue';
import { useSession } from '../stores/session';

// Project templates, stage windows, the client's stage strip and the intake answers.
const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
type Call = { method: string; path: string; body: any };
let calls: Call[];
function mockApi(routes: Record<string, (body: any) => Promise<Response>>) {
  calls = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path: String(url), body });
    const h = routes[`${method} ${String(url)}`];
    return h ? h(body) : json(404, { error: 'not_found' });
  });
}
async function noAxeViolations(el: Element) {
  const r = await axe.run(el, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
}
const tplList = { templates: [{ id: '11111111-1111-4111-8111-111111111111', name: 'Plain-language rewrite', service: 'Plain-language rewrite', description: '', stepCount: 2, updatedAt: '2026-12-01T00:00:00Z' }] };
const tpl = {
  ...tplList.templates[0],
  items: [
    { type: 'info', forWhom: 'client_team', title: 'Kickoff', body: '', link: null, linkSlot: null, reminderDaysBefore: 2, dueDayOffset: 0 },
    { type: 'approval', forWhom: 'approver', title: 'Review the rewrite', body: '', link: null, linkSlot: null, reminderDaysBefore: 2, dueDayOffset: 17 },
  ],
};

beforeEach(() => setActivePinia(createPinia()));
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('TemplatePicker', () => {
  it('in a form: copies the template steps into the list and keeps the kickoff date', async () => {
    mockApi({ 'GET /api/admin/templates': () => json(200, tplList), [`GET /api/admin/templates/${tpl.id}`]: () => json(200, tpl) });
    const w = mount(TemplatePicker, { props: { idPrefix: 't' }, attachTo: document.body });
    await flushPromises();
    await w.get('select').setValue(tpl.id);
    await w.get('input[type=date]').setValue('2027-03-01');
    await w.get('button').trigger('click');
    await flushPromises();
    const added = w.emitted('add')![0]![0] as any[];
    expect(added.map((i) => i.title)).toEqual(['Kickoff', 'Review the rewrite']);
    expect(added[1].dueDayOffset).toBe(17);
    expect(w.emitted('update:kickoff')!.pop()).toEqual(['2027-03-01']);
    expect(w.text()).toContain('Added 2 steps');
    await noAxeViolations(w.element);
  });

  it('on a client page: adds the steps to the project with the kickoff date', async () => {
    const pid = '22222222-2222-4222-8222-222222222222';
    mockApi({
      'GET /api/admin/templates': () => json(200, tplList),
      [`POST /api/admin/projects/${pid}/apply-template`]: () => json(200, { added: 2, kickoffDate: '2027-03-01' }),
    });
    const w = mount(TemplatePicker, { props: { idPrefix: 't', projectId: pid }, attachTo: document.body });
    await flushPromises();
    await w.get('select').setValue(tpl.id);
    await w.get('input[type=date]').setValue('2027-03-01');
    await w.get('button').trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ templateId: tpl.id, kickoffDate: '2027-03-01' });
    expect(w.emitted('applied')).toBeTruthy();
    expect(w.text()).toContain('counted from 2027-03-01');
  });

  it('asks for a choice first', async () => {
    mockApi({ 'GET /api/admin/templates': () => json(200, tplList) });
    const w = mount(TemplatePicker, { props: { idPrefix: 't' } });
    await flushPromises();
    await w.get('button').trigger('click');
    expect(w.text()).toContain('Choose a template first.');
  });
});

describe('Project templates settings page', () => {
  it('lists templates, opens one with due days, and saves it', async () => {
    useSession().me = { role: 'admin', email: 'o@x.example', staffRole: 'owner', needsSecondStep: false } as any;
    mockApi({
      'GET /api/admin/templates': () => json(200, tplList),
      [`GET /api/admin/templates/${tpl.id}`]: () => json(200, tpl),
      [`PUT /api/admin/templates/${tpl.id}`]: () => json(200, { id: tpl.id }),
    });
    const w = mount(ProjectTemplatesView, { attachTo: document.body });
    await flushPromises();
    expect(w.text()).toContain('Plain-language rewrite');
    // A table like the Automations page: one row per template, the name opens it, no list of buttons.
    expect(w.find('ul button').exists()).toBe(false);
    expect(w.findAll('thead th').map((h) => h.text())).toEqual(['Name', 'What it covers', 'Tasks', 'Updated']);
    await w.get('tbody a.name-link').trigger('click');
    await flushPromises();
    const due = w.findAll('input[type=number]');
    expect(due.length).toBeGreaterThan(0);
    await w.get('form').trigger('submit');
    await flushPromises();
    const put = calls.find((c) => c.method === 'PUT')!;
    expect(put.body.service).toBe('Plain-language rewrite');
    expect(put.body.items[1].dueDayOffset).toBe(17);
    expect(w.text()).toContain('do not change');
  });
});

describe('Stage windows (staff)', () => {
  it('saves only the windows that changed', async () => {
    const pid = '22222222-2222-4222-8222-222222222222';
    const win = { phase: 'project', text: 'early March', movedFrom: null, movedAt: null };
    mockApi({
      [`GET /api/admin/projects/${pid}/stage-windows`]: () => json(200, { windows: [] }),
      [`PUT /api/admin/projects/${pid}/stage-windows/project`]: () => json(200, { windows: [win] }),
    });
    const w = mount(StageWindowsEditor, { props: { projectId: pid }, attachTo: document.body });
    await flushPromises();
    await w.get('#sw-project').setValue('early March');
    await w.get('form').trigger('submit');
    await flushPromises();
    const puts = calls.filter((c) => c.method === 'PUT');
    expect(puts).toHaveLength(1);
    expect(puts[0]!.body).toEqual({ text: 'early March' });
    expect(w.text()).toContain('Saved.');
    await noAxeViolations(w.element);
  });
});

describe('Client stage strip', () => {
  const plan = (windows: unknown[]) => ({ project: { phase: 'project' }, windows });
  const win = (phase: string, text: string, movedFrom: string | null = null) => ({ phase, text, movedFrom, movedAt: null });

  it('is an ordered list that says the current stage in words, with windows, a moved note and Right now / Next', async () => {
    mockApi({
      'GET /api/me/stage-plan': () => json(200, plan([win('project', 'late March', 'early March'), win('closed', 'April')])),
      'GET /api/me/stage-email': () => json(200, { choice: 'off' }),
    });
    const w = mount(StageTracker, { props: { phase: 'project' }, attachTo: document.body });
    await flushPromises();
    expect(w.find('ol.phase-strip').exists()).toBe(true);
    expect(w.findAll('ol > li')).toHaveLength(3);
    expect(w.get('[aria-current="step"]').text()).toContain('Project');
    expect(w.get('[aria-current="step"]').text()).toContain('(current stage)');
    const text = w.text();
    expect(text).toContain('Right now');
    expect(text).toContain('Project. Expected: late March');
    expect(text).toContain('Next');
    expect(text).toContain('Wrap-up. Expected: April');
    expect(text).toContain('This window moved. It was early March.');
    expect(text).not.toMatch(/overdue|late for|missing|urgent|behind/i);
    await noAxeViolations(w.element);
  });

  it('works with no windows and with the plan unavailable', async () => {
    mockApi({});
    const w = mount(StageTracker, { props: { phase: 'onboarding' }, attachTo: document.body });
    await flushPromises();
    expect(w.findAll('ol > li')).toHaveLength(3);
    expect(w.find('.stage-email').exists()).toBe(false);
    expect(w.text()).not.toContain('Expected:');
    await noAxeViolations(w.element);
  });

  it('the email choice is off by default, labelled, keyboard-usable, and saves what is chosen', async () => {
    mockApi({
      'GET /api/me/stage-plan': () => json(200, plan([])),
      'GET /api/me/stage-email': () => json(200, { choice: 'off' }),
      'PUT /api/me/stage-email': (b) => json(200, { choice: b.choice }),
    });
    const w = mount(StageTracker, { props: { phase: 'project' }, attachTo: document.body });
    await flushPromises();
    const radios = w.findAll('input[type=radio]');
    expect(radios.map((r) => (r.element as HTMLInputElement).checked)).toEqual([true, false, false]);
    expect(w.get('legend').text()).toBe('Email me when the stage changes');
    await radios[1]!.setValue();
    await flushPromises();
    expect(calls.find((c) => c.method === 'PUT')!.body).toEqual({ choice: 'act' });
    expect(w.text()).toContain('Saved.');
    await noAxeViolations(w.element);
  });

  it('a closed project has every stage done and no Right now line', async () => {
    mockApi({ 'GET /api/me/stage-plan': () => json(200, plan([])), 'GET /api/me/stage-email': () => json(200, { choice: 'off' }) });
    const w = mount(StageTracker, { props: { phase: 'closed' } });
    await flushPromises();
    expect(w.findAll('.phase-word').map((x) => x.text())).toEqual(['Done', 'Done', 'Done']);
    expect(w.find('.now-next').exists()).toBe(false);
  });
});

describe('Intake answers (staff)', () => {
  it('shows saved answers as plain text, and nothing when there are none', async () => {
    mockApi({
      'GET /api/admin/organizations/org1/intake-answers': () =>
        json(200, { submissions: [{ id: 's1', createdAt: '2026-12-01T10:00:00Z', answers: [{ label: 'What is your project about?', value: '<b>Safe</b> lifting' }] }] }),
    });
    const w = mount(IntakeAnswers, { props: { organizationId: 'org1' } });
    await flushPromises();
    expect(w.text()).toContain('What their project is about');
    expect(w.get('dd').text()).toBe('<b>Safe</b> lifting');
    expect(w.find('dd b').exists()).toBe(false);
    vi.restoreAllMocks();
    mockApi({ 'GET /api/admin/organizations/org1/intake-answers': () => json(200, { submissions: [] }) });
    const none = mount(IntakeAnswers, { props: { organizationId: 'org1' } });
    await flushPromises();
    expect(none.find('section').exists()).toBe(true);
    expect(none.text()).toContain('What their project is about');
    expect(none.text()).toContain('same email');
    expect(none.find('dl').exists()).toBe(false);
  });
});

describe('Templates page', () => {
  it('has a Project and an Onboarding section; Onboarding holds the starting list and named templates', async () => {
    const raw = (await import('../views/admin/TemplatesView.vue?raw')).default as string;
    expect(raw).toContain("label: 'Project'");
    expect(raw).toContain("label: 'Onboarding'");
    expect(raw).toContain('<DefaultStepsView />');
    expect(raw).toContain('stage="onboarding"');
  });
});

describe('Default onboarding steps', () => {
  it('saves a changed step', async () => {
    const DefaultStepsView = (await import('../views/admin/DefaultStepsView.vue')).default;
    const mk = (type: string, title: string, linkSlot: string | null = null, extra: object = {}) => ({ type, forWhom: 'client_team', title, body: 'Some text.', link: null, linkSlot, reminderDaysBefore: 2, startsOff: false, ...extra });
    const items = [mk('info', 'Welcome to your project space'), mk('info', 'Your proposal'), mk('external_link', 'Sign the Services Agreement', 'agreement'), mk('external_link', 'Pay the deposit invoice (25%)', 'deposit_invoice'),
      mk('upload_request', 'Upload your documents'), mk('acknowledge', 'Review the course material'), mk('external_link', 'Book your kickoff call', 'kickoff'),
      mk('external_link', 'Project survey (optional)', null, { link: 'https://tally.so/r/GeelEe', startsOff: true, reminderDaysBefore: null })];
    const stored = { id: 't', name: 'Default', stage: 'onboarding', items, updatedAt: '2026-11-12T15:00:00Z' };
    mockApi({ 'GET /api/admin/templates/default': () => json(200, stored), 'PUT /api/admin/templates/default': () => json(200, { ok: true }) });
    const w = mount(DefaultStepsView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    await w.get('button[aria-controls="default-step-body-1"]').trigger('click');
    await w.get('#default-step-title-1').setValue('Your proposal, edited');
    await w.get('form').trigger('submit');
    await flushPromises();
    const put = calls.find((c) => c.method === 'PUT');
    expect(put?.body.items[1].title).toBe('Your proposal, edited');
    expect(w.text()).toContain('Saved');
    expect((w.get('#default-step-body-1').element as HTMLElement).style.display).toBe('none'); // the steps close again after a save
  });
});

describe('Step kinds', () => {
  it('names four kinds by what the client does, and a client action by sign, pay, book or other', async () => {
    const { KINDS, kindOf, actionOf, patchForKind, previewLine } = await import('../lib/stepKinds');
    expect(KINDS.map((k) => k.label)).toEqual(['Information', 'Review and approve', 'Send documents', 'Client action']);
    expect(kindOf({ type: 'acknowledge' })).toBe('approval'); // the old kind is the same as approve
    expect(patchForKind('client_action', { type: 'info' })).toEqual({ type: 'external_link', linkSlot: null });
    expect(patchForKind('upload_request', { type: 'external_link', linkSlot: 'agreement' })).toMatchObject({ type: 'upload_request', linkSlot: null, link: null });
    expect(actionOf({ type: 'external_link', linkSlot: 'deposit_invoice' })).toBe('pay');
    expect(previewLine({ type: 'external_link', linkSlot: 'agreement', title: 'Sign the agreement' })).toContain('Waiting for your signature');
    expect(previewLine({ type: 'approval', title: 'x' })).toContain('Approve or Request changes');
  });

  it('the picker changes the kind and shows what happens', async () => {
    const StepKindPicker = (await import('../components/StepKindPicker.vue')).default;
    const w = mount(StepKindPicker, { props: { step: { type: 'info', title: 'Welcome', linkSlot: null }, idPrefix: 'k' } });
    expect(w.text()).toContain('What happens:');
    await w.get('#k-kind').setValue('client_action');
    expect(w.emitted('patch')![0]).toEqual([{ type: 'external_link', linkSlot: null }]);
    await w.setProps({ step: { type: 'external_link', title: 'Pay', linkSlot: null } });
    await w.get('#k-action').setValue('pay');
    expect(w.emitted('patch')!.at(-1)).toEqual([{ linkSlot: 'deposit_invoice' }]);
  });
});
