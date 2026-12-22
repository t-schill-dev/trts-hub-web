import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CrmPipelineView from '../views/admin/CrmPipelineView.vue';
import { useSession } from '../stores/session';

const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }));
const card = { dealId: 'd1', organizationId: 'o1', organizationName: 'Sunrise Camps', stage: 'to_contact', contactName: 'Jordan P.', contactEmail: 'jordan@example.org', source: 'Cal.com', followUpOn: null, nextStep: 'Say hello', lifecycle: 'lead', proposalSentAt: null, valueEstimate: 1200, lostReason: null, isRfp: false, portalStage: null };
const stubs = { RouterLink: { props: ['to'], template: '<a class="rl"><slot /></a>' } };

beforeEach(() => {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    const p = String(url);
    if (p === '/api/admin/pipeline/board') return json({ cards: [card] });
    if (p === '/api/admin/today') return json({ tasks: [], calls: [], clientSteps: [], events: [], followUps: [] });
    if (p.includes('quiet')) return json([]);
    return json({});
  });
});
afterEach(() => vi.restoreAllMocks());

describe('pipeline card details', () => {
  it('opens details on a click of the card body, not on a click of the name', async () => {
    const w = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    const article = w.find('article.deal');
    await article.find('a').trigger('click');
    expect(w.find('.card-detail').exists()).toBe(false);
    await article.trigger('click');
    expect(w.find('.card-detail').text()).toContain('jordan@example.org');
  });

  it('does not open details right after a drag ends', async () => {
    const w = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    const article = w.find('article.deal');
    await article.trigger('dragstart');
    await article.trigger('dragend');
    await article.trigger('click');
    expect(w.find('.card-detail').exists()).toBe(false);
  });
});

describe('pipeline card editing (phones cannot drag)', () => {
  it('the owner can change the stage, value and follow-up from the details panel', async () => {
    const calls: { url: string; body: unknown }[] = [];
    vi.mocked(globalThis.fetch).mockImplementation((url, init) => {
      const p = String(url);
      if (init?.method === 'POST') calls.push({ url: p, body: JSON.parse(String(init.body)) });
      if (p === '/api/admin/pipeline/board') return json({ cards: [card] });
      if (p === '/api/admin/today') return json({ tasks: [], calls: [], clientSteps: [], events: [], followUps: [] });
      if (p.includes('quiet')) return json([]);
      if (p.endsWith('/proposal')) return json({ value: 1500, url: null });
      return json({ ok: true });
    });
    const w = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    await w.find('article.deal').trigger('click');
    const panel = w.get('.card-detail');
    expect(panel.find('select').exists()).toBe(true);
    await panel.get('select').setValue('contacted');
    await flushPromises();
    expect(calls.find((c) => c.url.endsWith('/stage'))?.body).toMatchObject({ stage: 'contacted' });
    await w.get('.card-detail #detail-follow-on').setValue('2026-12-30');
    await w.get('.card-detail #detail-next-step').setValue('Send the outline');
    await w.get('.card-detail .detail-follow').trigger('submit');
    await flushPromises();
    expect(calls.find((c) => c.url.endsWith('/follow-up'))?.body).toEqual({ followUpOn: '2026-12-30', nextStep: 'Send the outline' });
    const pv = w.get('.card-detail .proposal-value');
    await pv.get('input').setValue('1500');
    await pv.trigger('submit');
    await flushPromises();
    expect(calls.find((c) => c.url.endsWith('/proposal'))?.body).toMatchObject({ value: 1500 });
  });

  it('the assistant sees the details read only', async () => {
    useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' };
    const w = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    await w.find('article.deal').trigger('click');
    const panel = w.get('.card-detail');
    expect(panel.find('select').exists()).toBe(false);
    expect(panel.find('.detail-edit').exists()).toBe(false);
    expect(panel.text()).toContain('StageNew');
  });
});

describe('pipeline stage choice', () => {
  it('has a Stage dropdown with counts, and picking a stage hides the other columns on a wide screen', async () => {
    const w = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    const opts = w.findAll('#stage-pick option').map((o) => o.text());
    expect(opts[0]).toBe('All stages');
    expect(opts).toContain('New (1)');
    expect(w.findAll('.board-col.desk-off')).toHaveLength(0);
    await w.get('#stage-pick').setValue('to_contact');
    const hidden = w.findAll('section.board-col.m-column.desk-off');
    expect(hidden.length).toBeGreaterThan(3);
    expect(w.find('section.board-col.m-column:not(.desk-off) article.deal').exists()).toBe(true);
  });

  it('phone: one Stage dropdown with the count per stage shows one stage at a time, starting on the first with cards', async () => {
    const w = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    const sel = w.get('#stage-pick-phone');
    const opts = sel.findAll('option').map((o) => o.text());
    expect(opts).toContain('New (1)');
    expect(opts).toContain('Contacted (0)');
    expect(opts).toContain('Won (0)');
    expect((sel.element as HTMLSelectElement).value).toBe('to_contact');
    expect(w.findAll('.phone-head')).toHaveLength(0);
    expect(w.find('section.board-col.m-column:not(.phone-off) article.deal').exists()).toBe(true);
    await sel.setValue('contacted');
    const shown = w.findAll('section.board-col.m-column:not(.phone-off)');
    expect(shown).toHaveLength(1);
    expect(shown[0]!.find('article.deal').exists()).toBe(false);
  });
});
