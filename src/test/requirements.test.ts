import axe from 'axe-core';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RequirementsPanel from '../components/RequirementsPanel.vue';

// Phase 6b screens: the client's Requirements and the staff panel with the owner's triage.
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
const req = (o: Record<string, unknown> = {}) => ({
  id: 'r1', deliverableId: null, deliverableTitle: null, body: 'A glossary page', status: 'new', crNumber: null, crLabel: null,
  impactNote: null, awaitingApprover: false, approvedAt: null, approvedByName: null, submittedByName: 'Dana Reyes',
  createdAt: '2026-12-08T15:00:00Z', attachments: [], comments: [], ...o,
});
const cr = (o: Record<string, unknown> = {}) =>
  req({ status: 'change_request', crNumber: 1, crLabel: 'CR-1', impactNote: 'About 4 extra hours, USD 600.', awaitingApprover: true, ...o });
const clientList = (requirements: unknown[], isApprover = false) => ({ projectName: 'Harbor course', phase: 'project', isApprover, requirements });
const deliverables = { phase: 'project', projectName: 'Harbor course', isApprover: false, deliverables: [] };
async function noAxeViolations(el: Element) {
  const r = await axe.run(el, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
}
beforeEach(() => setActivePinia(createPinia()));
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});
const mountClient = async () => {
  const w = mount(RequirementsPanel, { props: { mode: 'client' }, attachTo: document.body });
  await flushPromises();
  return w;
};

describe('client requirements', () => {
  it('shows each status in words, and a change request waiting for the approver', async () => {
    mockApi({
      'GET /api/me/requirements': () => json(200, clientList([cr(), req({ id: 'r2', status: 'in_scope', body: 'Already planned' }), req({ id: 'r3', status: 'done', body: 'Old' })])),
      'GET /api/me/deliverables': () => json(200, deliverables),
    });
    const w = await mountClient();
    const text = w.text();
    for (const word of ['Change request', 'In scope', 'Done', 'CR-1', 'Waiting for your approver', 'About 4 extra hours, USD 600.']) expect(text).toContain(word);
    expect(text).not.toMatch(/reject/i);
    expect(w.findAll('button').some((b) => b.text().startsWith('Approve'))).toBe(false); // not the approver
    await noAxeViolations(w.element);
  });

  it('only the named approver sees Approve, and approving shows the work as authorized', async () => {
    let list = clientList([cr()], true);
    mockApi({
      'GET /api/me/requirements': () => json(200, list),
      'GET /api/me/deliverables': () => json(200, deliverables),
      'POST /api/me/requirements/r1/approve': () => {
        list = clientList([cr({ awaitingApprover: false, approvedAt: '2026-12-10T15:00:00Z', approvedByName: 'Dana Reyes' })], true);
        return json(200, list);
      },
    });
    const w = await mountClient();
    await w.findAll('button').find((b) => b.text() === 'Approve CR-1')!.trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.path === '/api/me/requirements/r1/approve')).toBe(true);
    expect(w.text()).toContain('The work is authorized');
    expect(w.findAll('button').some((b) => b.text().startsWith('Approve'))).toBe(false);
  });

  it('adds a requirement with a link, refuses empty text and an insecure link before sending', async () => {
    let list = clientList([]);
    mockApi({
      'GET /api/me/requirements': () => json(200, list),
      'GET /api/me/deliverables': () => json(200, { ...deliverables, deliverables: [] }),
      'POST /api/me/requirements': () => {
        list = clientList([req({ body: 'A quiz', attachments: [{ id: 'a1', link: 'https://example.org/q', document: null }] })]);
        return json(201, list);
      },
    });
    const w = await mountClient();
    expect(w.text()).toContain('No requirements yet.');
    // The form is folded behind a button.
    expect(w.find('form.req-form').exists()).toBe(false);
    await w.get('button.req-add-open').trigger('click');
    await w.find('form.req-form').trigger('submit');
    expect(w.find('[role=alert]').text()).toContain('Write what you would like');
    await w.find('textarea').setValue('A quiz');
    await w.find('input[type=url]').setValue('http://insecure.example');
    await w.find('form.req-form').trigger('submit');
    expect(w.find('[role=alert]').text()).toContain('https://');
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    await w.find('input[type=url]').setValue('https://example.org/q');
    await w.find('form.req-form').trigger('submit');
    await flushPromises();
    expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({ body: 'A quiz', links: ['https://example.org/q'] });
    expect(w.text()).toContain('A quiz');
    expect(w.find('a[href="https://example.org/q"]').exists()).toBe(true);
  });

  it('sends a comment on a requirement, and says when the project is closed', async () => {
    mockApi({
      'GET /api/me/requirements': () => json(200, clientList([req()])),
      'GET /api/me/deliverables': () => json(200, deliverables),
      'POST /api/me/requirements/r1/comments': () => json(409, { error: 'wrong_phase' }),
    });
    const w = await mountClient();
    await w.find('details textarea').setValue('Can this be short?');
    await w.find('details form').trigger('submit');
    await flushPromises();
    expect(w.find('[role=alert]').text()).toContain('closed');
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ body: 'Can this be short?' });
  });
});

describe('staff requirements', () => {
  it('the impact note shows only for a change request, and Save waits for a change', async () => {
    mockApi({ 'GET /api/admin/requirements?organizationId=o1': () => json(200, { requirements: [req({ organizationName: 'Harbor Co' })] }) });
    const w = mount(RequirementsPanel, { props: { mode: 'staff', organizationId: 'o1', canWrite: true }, attachTo: document.body });
    await flushPromises();
    const save = () => w.findAll('.triage button').find((b) => b.text() === 'Save changes')!;
    expect(w.find('.triage textarea').exists()).toBe(false);
    expect(w.text()).not.toContain('named approver reads this');
    expect(save().attributes('disabled')).toBeDefined();
    await w.find('.triage select').setValue('change_request');
    expect(w.find('.triage textarea').exists()).toBe(true);
    expect(w.text()).toContain('named approver reads this');
    expect(save().attributes('disabled')).toBeUndefined();
    await w.find('.triage select').setValue('new');
    expect(save().attributes('disabled')).toBeDefined();
  });
  it('the owner marks a requirement a change request with an impact note; the note is sent with the status', async () => {
    mockApi({
      'GET /api/admin/requirements?organizationId=o1': () => json(200, { requirements: [req({ organizationName: 'Harbor Co' })] }),
      'POST /api/admin/requirements/r1/status': (b) => json(200, cr({ impactNote: b.impactNote })),
    });
    const w = mount(RequirementsPanel, { props: { mode: 'staff', organizationId: 'o1', canWrite: true }, attachTo: document.body });
    await flushPromises();
    await w.find('.triage select').setValue('change_request');
    await w.find('.triage textarea').setValue('6 extra hours, USD 900');
    await w.findAll('.triage button').find((b) => b.text() === 'Save changes')!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ status: 'change_request', impactNote: '6 extra hours, USD 900' });
    expect(w.text()).toContain('CR-1');
    expect(w.text()).toContain("Waiting for the client's named approver");
    await noAxeViolations(w.element);
  });

  it('explains the missing impact note in plain words', async () => {
    mockApi({
      'GET /api/admin/requirements': () => json(200, { requirements: [req()] }),
      'POST /api/admin/requirements/r1/status': () => json(400, { error: 'impact_note_required' }),
    });
    const w = mount(RequirementsPanel, { props: { mode: 'staff', canWrite: true } });
    await flushPromises();
    await w.find('.triage select').setValue('change_request');
    await w.findAll('.triage button')[0]!.trigger('click');
    await flushPromises();
    expect(w.find('[role=alert]').text()).toContain('impact note');
  });

  it('the assistant sees the list but no triage controls or composer', async () => {
    mockApi({ 'GET /api/admin/requirements': () => json(200, { requirements: [req()] }) });
    const w = mount(RequirementsPanel, { props: { mode: 'staff', canWrite: false } });
    await flushPromises();
    expect(w.find('.triage').exists()).toBe(false);
    expect(w.find('details form').exists()).toBe(false);
    expect(w.findAll('button')).toHaveLength(0);
  });
});
