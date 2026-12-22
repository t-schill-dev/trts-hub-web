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
