import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CrmPipelineView from '../views/admin/CrmPipelineView.vue';
import AutomationsView from '../views/admin/AutomationsView.vue';
import MoveStage from '../components/MoveStage.vue';
import { dropTargets, RFP_STAGES, STAGE_LABEL } from '../lib/crm';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const base = { contactName: 'Jordan P.', contactEmail: null, proposalSentAt: null, followUpOn: null, nextStep: null, portalStage: null, source: 'Cal.com', lifecycle: 'lead', valueEstimate: null, lostReason: null };
const cards = [
  { ...base, dealId: 'a1', organizationId: 'o1', organizationName: 'Camp Association RFP', stage: 'rfp_applied', isRfp: true },
  { ...base, dealId: 'e1', organizationId: 'o2', organizationName: 'County RFP', stage: 'rfp_expired', isRfp: true },
  { ...base, dealId: 'n1', organizationId: 'o3', organizationName: 'Plain Lead', stage: 'to_contact', isRfp: false },
  { ...base, dealId: 't1', organizationId: 'o4', organizationName: 'Tagged Early', stage: 'to_contact', isRfp: true },
];
const stubs = { RouterLink: { template: '<a><slot /></a>' } };
let posts: { url: string; body: unknown }[] = [];
beforeEach(() => {
  setActivePinia(createPinia());
  posts = [];
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const p = String(url);
    if (init?.method === 'POST') {
      posts.push({ url: p, body: JSON.parse(String(init.body)) });
      if (p.endsWith('/lost-keep-days')) return json(200, { paused: false, lostKeepDays: 9, rules: [], templates: [], log: [] });
      return json(200, { ok: true });
    }
    if (p === '/api/admin/crm/board') return json(200, { cards });
    if (p === '/api/admin/crm/today') return json(200, { tasks: [], calls: [], clientSteps: [], events: [], followUps: [] });
    if (p === '/api/admin/automations') return json(200, { paused: false, lostKeepDays: 5, rules: [], templates: [], log: [] });
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());

describe('RFP stages on the pipeline', () => {
  it('names the stages and offers an RFP contact only its own', () => {
    expect(STAGE_LABEL.rfp_applied).toBe('RFP applied');
    expect(STAGE_LABEL.rfp_expired).toBe('RFP expired');
    expect(RFP_STAGES).toEqual(['rfp_applied', 'rfp_expired', 'won', 'lost']);
    expect(dropTargets('to_contact')).not.toContain('rfp_applied');
    const w = mount(MoveStage, { props: { id: 'x', stage: 'rfp_applied', name: 'Camp', isRfp: true } });
    expect(w.findAll('option').map((o) => o.text())).toEqual(['RFP applied', 'RFP expired', 'Won', 'Lost']);
    const plain = mount(MoveStage, { props: { id: 'y', stage: 'contacted', name: 'Camp' } });
    expect(plain.findAll('option').map((o) => o.text())).not.toContain('RFP applied');
  });

  it('shows RFP cards in their own section and keeps them off the main board', async () => {
    const w = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    const rfp = w.get('.rfp-board');
    expect(rfp.text()).toContain('Camp Association RFP');
    expect(rfp.text()).toContain('County RFP');
    expect(rfp.findAll('h3').map((h) => h.text().replace(/\s*\d+$/, ''))).toEqual(['RFP applied', 'RFP expired', 'Won', 'Lost']);
    expect(w.get('.board').text()).not.toContain('Camp Association RFP');
    expect(w.get('.board').text()).toContain('Plain Lead');
    // labelled but still in an early stage: stays on the main board, so nothing disappears
    expect(w.get('.board').text()).toContain('Tagged Early');
    expect(rfp.text()).not.toContain('Tagged Early');
  });

  it('moves an RFP card with its own Move to menu', async () => {
    const w = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    await w.get('.rfp-board select').setValue('rfp_expired');
    await flushPromises();
    expect(posts[0]).toEqual({ url: '/api/admin/crm/deals/a1/stage', body: { stage: 'rfp_expired', lostReason: '' } });
  });
});

describe('Lost cards setting on the Automations screen', () => {
  it('shows the days and saves a new number', async () => {
    const w = mount(AutomationsView, { global: { stubs } });
    await flushPromises();
    const input = w.get('#lost-days');
    expect((input.element as HTMLInputElement).value).toBe('5');
    await input.setValue('9');
    await w.get('#auto-lost-h').element.closest('section')!.querySelector('form')!.dispatchEvent(new Event('submit'));
    await flushPromises();
    expect(posts).toEqual([{ url: '/api/admin/automations/lost-keep-days', body: { days: 9 } }]);
    expect(w.text()).toContain('Lost cards now stay on the board for 9 days.');
  });

  it('refuses a number out of range without calling the API', async () => {
    const w = mount(AutomationsView, { global: { stubs } });
    await flushPromises();
    await w.get('#lost-days').setValue('400');
    await w.get('#auto-lost-h').element.closest('section')!.querySelector('form')!.dispatchEvent(new Event('submit'));
    await flushPromises();
    expect(posts).toHaveLength(0);
    expect(w.text()).toContain('from 1 to 365');
  });
});
