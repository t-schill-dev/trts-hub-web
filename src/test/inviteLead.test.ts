import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AddClientView from '../views/admin/AddClientView.vue';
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
const steps = { id: 'a', name: 'Default', stage: 'onboarding', updatedAt: '2026-11-17T12:00:00Z', items: [{ type: 'info', forWhom: 'client_team', title: 'Read the welcome', body: '', link: null, linkSlot: null, reminderDaysBefore: 2, startsOff: false }] };

let calls: { url: string; init?: RequestInit }[] = [];
beforeEach(() => {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'o@trts.example', needsSecondStep: false, staffRole: 'owner' };
  calls = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const path = String(url);
    calls.push({ url: path, init });
    if (path === `/api/admin/crm/contacts/${ORG}`) return json(200, record('lead'));
    if (path === '/api/admin/templates/default') return json(200, steps);
    if (path === '/api/admin/signing-counter') return json(404, { error: 'not_found' });
    if (path === `/api/admin/crm/contacts/${ORG}/invite`) return json(201, { organizationId: ORG, projectId: 'p', status: 'draft' });
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());

const stubs = { RouterLink: { template: '<a><slot /></a>' } };

describe('Invite to portal', () => {
  it('the owner sees the button on a lead, not on a client', async () => {
    const lead = mount(CrmContactView, { props: { id: ORG }, global: { stubs } });
    await flushPromises();
    expect(lead.text()).toContain('Invite to portal');
    vi.mocked(fetch).mockImplementation(() => json(200, record('client')));
    const client = mount(CrmContactView, { props: { id: ORG }, global: { stubs } });
    await flushPromises();
    expect(client.text()).not.toContain('Invite to portal');
    // Portal details live on the Client portal tab; the Sales tab points there.
    expect(client.text()).toContain('Client portal tab');
    // A portal person who is not a sales contact is still listed, marked Portal access.
    expect(client.text()).not.toContain('No one on this record yet');
  });

  it('a client added through the portal shows its portal people on the Sales tab', async () => {
    const r = record('client');
    vi.mocked(fetch).mockImplementation(() => json(200, { ...r, contacts: [] }));
    const w = mount(CrmContactView, { props: { id: ORG }, global: { stubs } });
    await flushPromises();
    expect(w.text()).not.toContain('No one on this record yet');
    expect(w.text()).toContain('Jordan P.');
    expect(w.text()).toContain('portal access only');
    expect(w.text()).toContain('Invited, not signed in yet');
    // Read-only here: no Edit or Remove for a portal person.
    expect(w.findAll('button').some((b) => b.text().startsWith('Remove'))).toBe(false);
  });

  it('the wizard starts from the lead and posts to the invite route', async () => {
    const w = mount(AddClientView, { props: { leadId: ORG }, global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('Invite to portal');
    expect((w.find('#client-name').element as HTMLInputElement).value).toBe('Youth camp nonprofit');
    expect((w.find('#client-name').element as HTMLInputElement).readOnly).toBe(true);
    for (let i = 0; i < 5; i++) {
      await w.find('form').trigger('submit');
      await flushPromises();
    }
    expect(w.text()).toContain('Youth camp nonprofit');
    await w.findAll('button').find((b) => b.text() === 'Save draft')!.trigger('click');
    await flushPromises();
    const post = calls.find((c) => c.url.endsWith('/invite'));
    expect(post).toBeTruthy();
    expect(JSON.parse(String(post!.init!.body))).toMatchObject({ send: false, contacts: [{ email: 'jordan@camp.example' }] });
  });
});
