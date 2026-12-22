import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ClientList from '../components/ClientList.vue';
import CrmPipelineView from '../views/admin/CrmPipelineView.vue';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const base = { contactName: 'Jordan P.', contactEmail: null, proposalSentAt: null, valueEstimate: null, lostReason: null, source: 'Cal.com', followUpOn: null, nextStep: null, portalStage: null };
const cards = [
  { ...base, dealId: 'd1', organizationId: 'o1', organizationName: 'Won Not Added', stage: 'won', lifecycle: 'lead' },
  { ...base, dealId: 'd2', organizationId: 'o2', organizationName: 'Already Client', stage: 'won', lifecycle: 'client' },
  { ...base, dealId: 'd3', organizationId: 'o3', organizationName: 'Still Talking', stage: 'contacted', lifecycle: 'lead' },
];
const stubs = { RouterLink: { template: '<a><slot /></a>' } };
beforeEach(() => {
  setActivePinia(createPinia());
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    const p = String(url);
    if (p === '/api/admin/pipeline/board') return json(200, { cards });
    if (p === '/api/admin/projects') return json(200, { clients: [] });
    if (p === '/api/admin/today') return json(200, { tasks: [], calls: [], clientSteps: [], events: [] });
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());
const as = (role: 'owner' | 'assistant') => {
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: role };
};

describe('Won contacts and the Clients tab', () => {
  it('Won leads wait on top of Clients with Invite to portal; added clients are not listed there', async () => {
    as('owner');
    const w = mount(ClientList, { global: { stubs } });
    await flushPromises();
    const box = w.find('.pending-clients');
    expect(box.text()).toContain('Won Not Added');
    expect(box.text()).toContain('Invite to portal');
    expect(box.text()).not.toContain('Already Client');
    expect(box.text()).not.toContain('Still Talking');
  });

  it('the assistant sees them pending but has no Invite to portal button', async () => {
    as('assistant');
    const w = mount(ClientList, { global: { stubs } });
    await flushPromises();
    expect(w.find('.pending-clients').text()).toContain('Pending: owner invites');
    expect(w.find('.pending-clients a.button-link').exists()).toBe(false);
  });

  it('the pipeline keeps Won leads but drops clients already added', async () => {
    as('owner');
    const w = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('Won Not Added');
    expect(w.text()).toContain('Still Talking');
    expect(w.text()).not.toContain('Already Client');
  });
});
