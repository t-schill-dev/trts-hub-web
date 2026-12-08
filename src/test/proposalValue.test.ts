import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProposalValue from '../components/ProposalValue.vue';
import CrmPipelineView from '../views/admin/CrmPipelineView.vue';
import FunnelView from '../views/admin/FunnelView.vue';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const base = { contactName: 'Jordan P.', contactEmail: null, proposalSentAt: null, followUpOn: null, nextStep: null, portalStage: null, source: 'Cal.com' };
const cards = [
  { ...base, dealId: 'w1', organizationId: 'o1', organizationName: 'Won Co', stage: 'won', lifecycle: 'lead', valueEstimate: 4200, lostReason: null },
  { ...base, dealId: 'l1', organizationId: 'o2', organizationName: 'Lost Co', stage: 'lost', lifecycle: 'lead', valueEstimate: 1500, lostReason: 'Budget or timing' },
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
      return json(200, { value: 4200, url: null });
    }
    if (p === '/api/admin/crm/board') return json(200, { cards });
    if (p === '/api/admin/crm/today') return json(200, { tasks: [], calls: [], clientSteps: [], events: [] });
    if (p.startsWith('/api/admin/crm/funnel')) return json(200, { sources: [], origins: [], links: [], monthly: [], cells: [{ source: 'LinkedIn', origin: 'inbound', stage: 'to_contact', count: 1, value: 0 }, { source: 'LinkedIn', origin: 'inbound', stage: 'won', count: 2, value: 8400 }] });
    if (p === '/api/admin/crm/revenue') return json(200, {
      months: [{ month: '2026-12', wonCount: 2, wonValue: 8400, lostCount: 1, lostValue: 1500 }],
      openValue: 6000, openWithoutValue: 1, wonWithoutValue: 0,
    });
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());

describe('Proposal value, Closed column and revenue', () => {
  it('saves the value as a number, with no link field, and keeps a link saved earlier', async () => {
    const w = mount(ProposalValue, { props: { dealId: 'd1', value: null, url: 'https://drive.google.com/file/d/abc' } });
    expect(w.find('input[type="url"]').exists()).toBe(false);
    expect(w.text()).not.toContain('Open the proposal');
    await w.get('input[id="pv-d1"]').setValue('$4,200');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(posts).toEqual([{ url: '/api/admin/crm/deals/d1/proposal', body: { value: 4200, url: 'https://drive.google.com/file/d/abc' } }]);
  });

  it('refuses a value that is not a number without calling the API', async () => {
    const w = mount(ProposalValue, { props: { dealId: 'd1', value: null, url: null } });
    await w.get('input[id="pv-d1"]').setValue('lots');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(posts).toHaveLength(0);
    expect(w.get('[role="alert"]').text()).toContain('number');
  });

  it('the Closed column keeps Won above Lost, with value and reason', async () => {
    const w = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    const col = w.get('.closed-col');
    const text = col.text();
    expect(text.indexOf('Won Co')).toBeLessThan(text.indexOf('Lost Co'));
    expect(text).toContain('$4,200');
    expect(text).toContain('Budget or timing');
    expect(col.text()).toContain('Invite');
    // Lost cards can be dragged back out, in case it was a wrong move
    expect(w.get('.closed-lost article').attributes('draggable')).toBe('true');
  });

  it('the Funnel shows revenue by month and what is open', async () => {
    const w = mount(FunnelView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('Open in the pipeline: $6,000');
    expect(w.text()).toContain('December 2026');
    expect(w.text()).toContain('$8,400');
    expect(w.text()).toContain('1 without a value yet');
    expect(w.find('.funnel-tiles').text()).toContain('$8,400');
  });
});

describe('Dropping a card on Lost', () => {
  it('asks for a reason before marking it Lost', async () => {
    const w = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    // drag the Won card (the Closed column's first card) and drop it on the Lost list
    const dt = { setData: () => undefined, effectAllowed: '', dropEffect: '' };
    await w.get('.closed-won article').trigger('dragstart', { dataTransfer: dt });
    await w.get('.closed-lost').trigger('dragover', { dataTransfer: dt });
    await w.get('.closed-lost').trigger('drop', { dataTransfer: dt });
    await flushPromises();
    expect(w.find('.lost-reason').exists()).toBe(true);
    expect(posts).toHaveLength(0); // nothing saved until a reason is picked
    await w.find('.closed-lost form.lost-reason').trigger('submit');
    await flushPromises();
    expect(posts.some((p) => p.url.endsWith('/stage') && (p.body as any).stage === 'lost')).toBe(true);
  });
});

describe('Nurture popup', () => {
  it('can be closed, or the move undone back to the earlier stage', async () => {
    const lead = { ...cards[0], dealId: 'n1', organizationId: 'o9', organizationName: 'Moved By Mistake', stage: 'contacted', lifecycle: 'lead', valueEstimate: null };
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockImplementation((url: unknown, init?: RequestInit) => {
      const p = String(url);
      if (init?.method === 'POST') {
        posts.push({ url: p, body: JSON.parse(String(init.body)) });
        return json(200, { ok: true });
      }
      if (p === '/api/admin/crm/board') return json(200, { cards: [lead] });
      if (p === '/api/admin/crm/today') return json(200, { tasks: [], calls: [], clientSteps: [], events: [] });
      return json(404, { error: 'not_found' });
    });
    const w = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    const sel = w.get('select[id="mv-n1"]');
    await sel.setValue('nurture');
    await flushPromises();
    expect(w.find('.nurture-pop').exists()).toBe(true);
    await w.findAll('.nurture-pop button').find((b) => b.text() === 'Close')!.trigger('click');
    expect(w.find('.nurture-pop').exists()).toBe(false);
    // again: undo puts the card back where it was
    await w.get('select[id="mv-n1"]').setValue('nurture');
    await flushPromises();
    posts.length = 0;
    await w.findAll('.nurture-pop button').find((b) => b.text().startsWith('Undo'))!.trigger('click');
    await flushPromises();
    expect(posts).toEqual([{ url: '/api/admin/crm/deals/n1/stage', body: { stage: 'contacted', lostReason: '' } }]);
  });
});
