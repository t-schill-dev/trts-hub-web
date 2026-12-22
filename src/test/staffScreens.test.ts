import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CrmPipelineView from '../views/admin/CrmPipelineView.vue';
import FunnelView from '../views/admin/FunnelView.vue';
import { stageTitle } from '../lib/crm';
import { formatCalendarShort } from '../lib/format';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const card = {
  dealId: 'p1', organizationId: 'o1', organizationName: 'Proposal Co', contactName: 'Jordan P.', contactEmail: null, source: 'Cal.com',
  stage: 'proposal_sent', lifecycle: 'lead', valueEstimate: 7500, lostReason: null, proposalSentAt: '2026-11-20T12:00:00Z',
  followUpOn: '2099-12-10', nextStep: null, portalStage: null,
};
const stubs = { RouterLink: { template: '<a><slot /></a>' } };

beforeEach(() => {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    const p = String(url);
    if (p === '/api/admin/crm/board') return json(200, { cards: [card] });
    if (p === '/api/admin/crm/today') return json(200, { tasks: [], calls: [{ uid: 'k1', title: 'Call', organizationId: 'o1', organizationName: 'Proposal Co', startsAt: '2099-12-09T15:00:00Z' }], clientSteps: [], events: [] });
    if (p.startsWith('/api/admin/crm/funnel')) return json(200, { sources: [], origins: [], links: [], monthly: [], cells: [{ source: 'LinkedIn', origin: 'inbound', stage: 'to_contact', count: 1, value: 0 }, { source: 'LinkedIn', origin: 'inbound', stage: 'won', count: 2, value: 8400 }] });
    if (p === '/api/admin/crm/revenue') return json(200, { months: [], openValue: 0, openWithoutValue: 0, wonWithoutValue: 0 });
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());

describe('Pipeline card', () => {
  it('shows value and date on one line, keeps send and undo under More, and drops the booked call when a date shows', async () => {
    const w = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    const deal = w.get('.board-col article');
    expect(deal.get('.deal-meta').text()).toMatch(/^\$7,500 · Dec 10/);
    expect(deal.text()).not.toContain('Call booked');
    const more = deal.get('details.card-more');
    expect(more.get('summary').text()).toContain('More');
    expect(more.text()).toContain('Send proposal again');
    expect(more.text()).toContain('Undo');
    // Outside More the card has the Move to select and no other button.
    expect(deal.findAll('button').filter((b) => !more.element.contains(b.element))).toHaveLength(0);
    expect(deal.find('select').exists()).toBe(true);
  });
});

describe('Funnel tables', () => {
  it('scroll sideways on a phone instead of stacking', async () => {
    const w = mount(FunnelView, { global: { stubs } });
    await flushPromises();
    expect(w.findAll('table.scroll-table').length).toBeGreaterThan(0);
    expect(w.find('table.stack-table').exists()).toBe(false);
  });
});

describe('Wording and dates', () => {
  it('writes timeline stage changes with the stage pill names', () => {
    expect(stageTitle('Stage: Call booked to Proposal sent')).toBe('Stage: Get to know call to Proposal');
    expect(stageTitle('Stage: New to Lost')).toBe('Stage: New to Lost');
    expect(stageTitle('A note')).toBe('A note');
  });
  it('drops the year for dates in the current year', () => {
    const y = new Date().getFullYear();
    expect(formatCalendarShort(`${y}-12-10`)).toBe('Dec 10');
    expect(formatCalendarShort(`${y - 1}-12-10`)).toBe(`Dec 10, ${y - 1}`);
  });
});
