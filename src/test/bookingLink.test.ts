import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CrmContactView from '../views/admin/CrmContactView.vue';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const ORG = '11111111-1111-4111-8111-111111111111';
const record = (lifecycle: string) => ({
  organization: { id: ORG, name: 'Youth camp nonprofit', lifecycle, source: 'Cal.com', origin: 'inbound', tags: [], createdAt: '2026-11-17T12:00:00Z', archivedAt: null, possibleDuplicateOf: null, possibleDuplicateName: null },
  contacts: [{ id: '33333333-3333-4333-8333-333333333333', name: 'Jordan P.', email: 'jordan@camp.example', title: null, phone: null, isMain: true, portalAccess: false }],
  deals: [{ id: '22222222-2222-4222-8222-222222222222', title: 'Youth camp nonprofit', need: 'Staff training', stage: 'won', nextStep: null, followUpOn: null, valueEstimate: null, wonAt: null, lostReason: null, proposalSentAt: null, proposalUrl: null }],
  timeline: [],
  portal: lifecycle === 'lead' ? null : {
    status: 'active', projectName: 'Staff training course', phase: 'onboarding', stepsDone: 2, stepsTotal: 7, waitingOnOwner: 1,
    people: [{ name: 'Jordan P.', email: 'jordan@camp.example', invitedAt: '2026-11-18T12:00:00Z', lastSignInAt: null }],
  },
  portalActivity: [],
});

beforeEach(() => {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'o@trts.example', needsSecondStep: false, staffRole: 'owner' };
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
    String(url) === `/api/admin/organizations/${ORG}` ? json(200, record('lead')) : json(404, { error: 'not_found' }));
});
afterEach(() => vi.restoreAllMocks());

describe('Copy booking link', () => {
  it('copies the discovery call link with source=email', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const w = mount(CrmContactView, { props: { id: ORG }, global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    const b = w.findAll('button').find((x) => x.text() === 'Copy booking link')!;
    await b.trigger('click');
    await flushPromises();
    expect(writeText).toHaveBeenCalledWith('https://cal.com/saige-schill/discovery-call?source=email');
    expect(w.text()).toContain('Copied');
  });
});
