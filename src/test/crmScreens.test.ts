import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CrmPipelineView from '../views/admin/CrmPipelineView.vue';
import CrmContactView from '../views/admin/CrmContactView.vue';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

const ORG = '11111111-1111-4111-8111-111111111111';
const DEAL = '22222222-2222-4222-8222-222222222222';
const card = { dealId: DEAL, organizationId: ORG, organizationName: 'Youth camp nonprofit', stage: 'to_contact', contactName: 'Jordan P.', contactEmail: 'jordan@camp.example', proposalSentAt: null, source: 'Cal.com', followUpOn: null, nextStep: null, lifecycle: 'lead' };
const record = {
  organization: { id: ORG, name: 'Youth camp nonprofit', lifecycle: 'lead', source: 'Cal.com', origin: 'inbound', tags: [], createdAt: '2026-11-17T12:00:00Z', archivedAt: null },
  contacts: [{ id: '33333333-3333-4333-8333-333333333333', name: 'Jordan P.', email: null, title: null, phone: null, isMain: true }],
  deals: [{ id: DEAL, title: 'Youth camp nonprofit', need: null, stage: 'to_contact', nextStep: null, followUpOn: null, valueEstimate: null, wonAt: null, lostReason: null, proposalSentAt: null }],
  timeline: [{ id: 1, kind: 'lead_created', title: 'Lead created', body: null, createdAt: '2026-11-17T12:00:00Z' }],
  portal: null,
  portalActivity: [],
};

beforeEach(() => {
  setActivePinia(createPinia());
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    const path = String(url);
    if (path === '/api/admin/crm/board') return json(200, { cards: [card] });
    if (path.startsWith('/api/admin/crm/contacts/')) return json(200, record);
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());

const stubs = { RouterLink: { template: '<a><slot /></a>' } };
function as(role: 'owner' | 'assistant') {
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: role };
}

describe('CRM screens by role', () => {
  it('the owner sees Add lead, the Move to menu and the note form', async () => {
    as('owner');
    const board = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    expect(board.text()).toContain('Youth camp nonprofit');
    expect(board.text()).toContain('Add lead');
    expect(board.find('select[id^="mv-"]').exists()).toBe(true);

    const rec = mount(CrmContactView, { props: { id: ORG }, global: { stubs } });
    await flushPromises();
    expect(rec.find('#note').exists()).toBe(true);
    expect(rec.find('select[id^="mv-"]').exists()).toBe(true);
  });

  it('Proposal card: SEND opens the draft, and only "Yes, sent" stores the date', async () => {
    as('owner');
    const calls: { url: string; body: unknown }[] = [];
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockImplementation((url: unknown, init?: RequestInit) => {
      const path = String(url);
      if (init?.method === 'POST') {
        calls.push({ url: path, body: JSON.parse(String(init.body)) });
        return json(200, { proposalSentAt: '2026-12-03T19:00:00Z' });
      }
      if (path === '/api/admin/crm/board') return json(200, { cards: [{ ...card, stage: 'proposal_sent' }] });
      return json(404, { error: 'not_found' });
    });
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const board = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    expect(board.text()).toContain('Proposal not sent yet');
    expect(board.text()).not.toContain('Proposal sent');
    const send = board.findAll('button').find((b) => b.text().startsWith('Send proposal'))!;
    await send.trigger('click');
    const url = String(open.mock.calls[0]?.[0]);
    expect(url).toContain('mail.google.com');
    expect(decodeURIComponent(url)).toContain('to=jordan@camp.example');
    expect(calls).toHaveLength(0); // opening the draft changes nothing
    const yes = board.findAll('button').find((b) => b.text() === 'Yes, sent')!;
    await yes.trigger('click');
    await flushPromises();
    expect(calls).toEqual([{ url: `/api/admin/crm/deals/${DEAL}/proposal-sent`, body: { sent: true } }]);
  });

  it('shows the stage words and categories; Lost asks for a reason before it saves', async () => {
    as('owner');
    const calls: { url: string; body: unknown }[] = [];
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockImplementation((url: unknown, init?: RequestInit) => {
      const path = String(url);
      if (init?.method === 'POST') {
        calls.push({ url: path, body: JSON.parse(String(init.body)) });
        return json(200, { ok: true });
      }
      if (path === '/api/admin/crm/board') return json(200, { cards: [card] });
      return json(404, { error: 'not_found' });
    });
    const board = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    for (const word of ['Lead', 'Opportunity', 'Client', 'New', 'Get to know call', 'Qualified']) expect(board.text()).toContain(word);
    expect(board.text()).not.toContain('Partner');
    const select = board.find(`#mv-${DEAL}`);
    await select.setValue('lost');
    expect(calls).toHaveLength(0);
    expect(board.find(`#lr-${DEAL}`).exists()).toBe(true);
    await board.find(`#lr-${DEAL}`).setValue('Not a fit');
    await board.find('form.lost-reason').trigger('submit');
    await flushPromises();
    expect(calls[0]).toEqual({ url: `/api/admin/crm/deals/${DEAL}/stage`, body: { stage: 'lost', lostReason: 'Not a fit' } });
  });

  it('the assistant reads everything and sees no change controls', async () => {
    as('assistant');
    const board = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    expect(board.text()).toContain('Youth camp nonprofit');
    expect(board.text()).not.toContain('Add lead');
    expect(board.find('select[id^="mv-"]').exists()).toBe(false);

    const rec = mount(CrmContactView, { props: { id: ORG }, global: { stubs } });
    await flushPromises();
    expect(rec.text()).toContain('Read-only access');
    expect(rec.find('#note').exists()).toBe(false);
    expect(rec.find('select[id^="mv-"]').exists()).toBe(false);
  });
});
