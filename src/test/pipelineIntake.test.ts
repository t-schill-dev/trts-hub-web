import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import CrmContactsView from '../views/admin/CrmContactsView.vue';
import CrmPipelineView from '../views/admin/CrmPipelineView.vue';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const row = (n: number, extra: Record<string, unknown> = {}) => ({
  organizationId: uuid(n), name: `ZZ Test ${String(n).padStart(3, '0')}`, lifecycle: 'lead', tags: n % 2 ? ['RFP'] : [], source: null, origin: null,
  contactName: 'ZZ Test Person', stage: null, followUpOn: null, lastActivityAt: null, portalStage: null, active: true, emails: [], people: [], possibleDuplicateOf: null, ...extra,
});
const card = (n: number, stage: string) => ({
  dealId: uuid(1000 + n), organizationId: uuid(n), organizationName: `ZZ Test ${String(n).padStart(3, '0')}`, stage, contactName: 'ZZ Test Person',
  contactEmail: null, proposalSentAt: null, valueEstimate: null, lostReason: null, source: null, followUpOn: null, nextStep: null, lifecycle: 'lead', portalStage: null,
});
const stubs = { RouterLink: { template: '<a><slot /></a>' } };
const owner = () => { useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' }; };
const calls: { path: string; body: any }[] = [];
let addAnswer: any;
let quietList: any[] = [];
let contacts: any[] = [];
let board: any[] = [];

beforeEach(() => {
  setActivePinia(createPinia());
  calls.length = 0;
  addAnswer = { added: 2, stage: 'to_contact', skipped: [], needsConfirm: null };
  quietList = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const path = String(url);
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    if (init?.method === 'POST') calls.push({ path, body });
    if (path === '/api/admin/crm/contacts') return json(200, { contacts });
    if (path === '/api/admin/crm/board') return json(200, { cards: board });
    if (path === '/api/admin/crm/today') return json(200, { tasks: [], followUps: [], calls: [], clientSteps: [] });
    if (path === '/api/admin/crm/quiet-leads') return json(200, { leads: quietList });
    if (path === '/api/admin/crm/pipeline/add') return json(200, body.force ? { ...addAnswer, needsConfirm: null, added: 3 } : addAnswer);
    if (path === '/api/admin/crm/pipeline/move') return json(200, { moved: body.dealIds.length, stage: body.stage });
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());

describe('Contacts: select and add to pipeline', () => {
  it('ticks rows, adds them in the chosen stage, and says what was added', async () => {
    owner();
    contacts = [row(1), row(2), row(3, { stage: 'contacted' }), row(4, { lifecycle: 'client' })];
    const w = mount(CrmContactsView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    expect(w.find(`#pick-${uuid(3)}`).exists()).toBe(false); // already on the board
    expect(w.find(`#pick-${uuid(4)}`).exists()).toBe(false); // a client
    await w.find(`#pick-${uuid(1)}`).setValue(true);
    await w.find(`#pick-${uuid(2)}`).setValue(true);
    expect(w.text()).toContain('2 selected');
    expect((w.find('#add-stage').element as HTMLSelectElement).value).toBe('to_contact');
    await w.findAll('button').find((b) => b.text() === 'Add to pipeline')!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.path.endsWith('/pipeline/add'))!.body).toMatchObject({ organizationIds: [uuid(1), uuid(2)], stage: 'to_contact', force: false });
    expect(w.text()).toContain('Added 2 to the pipeline (New).');
    expect(w.text()).not.toContain('2 selected');
    const r = await axe.run(w.element as HTMLElement, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
    w.unmount();
  });

  it('select all on the page, then all who match; pages of 50', async () => {
    owner();
    contacts = Array.from({ length: 120 }, (_, i) => row(i + 1));
    const w = mount(CrmContactsView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('Page 1 of 3');
    await w.find('#pick-page').setValue(true);
    expect(w.text()).toContain('50 selected');
    await w.findAll('button').find((b) => b.text().startsWith('Select all 120'))!.trigger('click');
    expect(w.text()).toContain('120 selected');
    await w.findAll('button').find((b) => b.text().startsWith('Next'))!.trigger('click');
    expect(w.text()).toContain('Page 2 of 3');
  });

  it('asks once when a column would pass its limit, and Add anyway sends force', async () => {
    owner();
    contacts = [row(1), row(2), row(3)];
    addAnswer = { added: 0, stage: 'to_contact', skipped: [], needsConfirm: { current: 24, adding: 3, limit: 25 } };
    const w = mount(CrmContactsView, { global: { stubs } });
    await flushPromises();
    await w.find('#pick-page').setValue(true);
    await w.findAll('button').find((b) => b.text() === 'Add to pipeline')!.trigger('click');
    await flushPromises();
    expect(w.text()).toContain('New would hold 27, and the limit is 25.');
    expect(calls).toHaveLength(1);
    await w.findAll('button').find((b) => b.text() === 'Add anyway')!.trigger('click');
    await flushPromises();
    expect(calls[1]!.body).toMatchObject({ force: true });
    expect(w.text()).toContain('Added 3 to the pipeline');
  });

  it('filters by tag and by not on the pipeline; the assistant sees no tick boxes', async () => {
    owner();
    contacts = [row(1), row(2), row(3, { stage: 'contacted' })];
    const w = mount(CrmContactsView, { global: { stubs } });
    await flushPromises();
    await w.find('#board-filter').setValue('off');
    expect(w.text()).toContain('2 contacts');
    await w.find('#tag-filter').setValue('RFP');
    expect(w.text()).toContain('1 contacts');
    useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' };
    const w2 = mount(CrmContactsView, { global: { stubs } });
    await flushPromises();
    expect(w2.find('input[type=checkbox]').exists()).toBe(false);
    expect(w2.text()).not.toContain('Add to pipeline');
  });
});

describe('Pipeline: short columns, limits and quiet leads', () => {
  it('shows 8 cards with Show N more, the count against the limit, and a side list', async () => {
    owner();
    board = Array.from({ length: 27 }, (_, i) => card(i + 1, 'to_contact'));
    const w = mount(CrmPipelineView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    const col = w.findAll('section.board-col')[0]!;
    expect(col.findAll('article.deal')).toHaveLength(8);
    expect(col.text()).toContain('27 / 25');
    expect(col.text()).toContain('Over the limit of 25');
    await col.find('button.show-more').trigger('click');
    expect(w.find('.side-list').findAll('li')).toHaveLength(27);
    expect(w.text()).not.toContain('Add lead');
    const r = await axe.run(w.element as HTMLElement, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
    w.unmount();
  });

  it('offers quiet leads, lets the owner untick some, and moves only the ticked ones on a click', async () => {
    owner();
    board = [card(1, 'contacted'), card(2, 'contacted')];
    quietList = [
      { dealId: uuid(1001), organizationId: uuid(1), organizationName: 'ZZ Test 001', stage: 'contacted', contactName: null, lastActivityAt: '2026-11-01T00:00:00Z', daysQuiet: 30 },
      { dealId: uuid(1002), organizationId: uuid(2), organizationName: 'ZZ Test 002', stage: 'contacted', contactName: null, lastActivityAt: '2026-11-02T00:00:00Z', daysQuiet: 29 },
    ];
    const w = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('2 leads have been quiet for 21 days');
    expect(calls).toHaveLength(0); // nothing moves by itself
    await w.findAll('button').find((b) => b.text() === 'Review the list')!.trigger('click');
    await w.find(`#q-${uuid(1002)}`).setValue(false);
    await w.findAll('button').find((b) => b.text() === 'Move 1 to Nurture')!.trigger('click');
    await flushPromises();
    expect(calls[0]).toMatchObject({ path: '/api/admin/crm/pipeline/move', body: { dealIds: [uuid(1001)], stage: 'nurture' } });
  });

  it('the assistant sees no quiet-leads prompt', async () => {
    useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' };
    board = [card(1, 'contacted')];
    quietList = [{ dealId: uuid(1001), organizationId: uuid(1), organizationName: 'ZZ Test 001', stage: 'contacted', contactName: null, lastActivityAt: '2026-11-01T00:00:00Z', daysQuiet: 30 }];
    const w = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).not.toContain('been quiet');
  });

  it('wording has no em dash and never says rejected', () => {
    const src = [CrmPipelineView.toString(), CrmContactsView.toString()].join(' ');
    expect(src).not.toContain('—');
    expect(src.toLowerCase()).not.toContain('rejected');
  });
});
