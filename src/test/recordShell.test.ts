import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import RecordShell from '../views/admin/RecordShell.vue';
import { router as appRouter } from '../router';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const ORG = '11111111-1111-4111-8111-111111111111';
const record = (lifecycle: 'lead' | 'client') => ({
  organization: { id: ORG, name: 'Youth camp nonprofit', lifecycle, source: 'Cal.com', origin: 'inbound', tags: [], createdAt: '2026-11-17T12:00:00Z', archivedAt: null, possibleDuplicateOf: null, possibleDuplicateName: null },
  contacts: [],
  deals: [{ id: '22222222-2222-4222-8222-222222222222', title: 'Youth camp', need: null, stage: lifecycle === 'lead' ? 'contacted' : 'won', nextStep: null, followUpOn: null, valueEstimate: null, wonAt: null, lostReason: null, proposalSentAt: null, proposalUrl: null }],
  timeline: [],
  portal: lifecycle === 'lead' ? null : { status: 'active', projectName: 'Staff training course', phase: 'onboarding', stepsDone: 2, stepsTotal: 7, waitingOnOwner: 1, people: [] },
  portalActivity: [],
});

const Tab = (text: string) => ({ template: `<p class="tab-body">${text}</p>` });
function makeRouter() {
  const Empty = { template: '<div />' };
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin', name: 'admin', component: Empty },
      { path: '/admin/contacts', name: 'admin-contacts', component: Empty },
      { path: '/admin/preview-client', name: 'admin-preview-client', component: Empty },
      {
        path: '/admin/records/:id', component: RecordShell, props: true,
        children: [
          { path: '', name: 'admin-contact', component: Tab('sales tab') },
          { path: 'portal', name: 'admin-client', component: Tab('portal tab') },
        ],
      },
    ],
  });
}
async function open(path: string) {
  const router = makeRouter();
  await router.push(path);
  const w = mount({ template: '<router-view />' }, { global: { plugins: [router] } });
  await flushPromises();
  return w;
}

beforeEach(() => setActivePinia(createPinia()));
afterEach(() => vi.restoreAllMocks());

describe('one record, two tabs', () => {
  it('a client has one header and a Sales and a Client portal tab', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(200, record('client')));
    const w = await open(`/admin/records/${ORG}/portal`);
    expect(w.get('h1').text()).toBe('Youth camp nonprofit');
    expect(w.text()).toContain('Sales: Won');
    expect(w.text()).toContain('Staff training course, 2 of 7 steps done');
    // The portal tab carries its own Preview link beside Rename; the shell shows it on the Sales tab.
    expect(w.text()).not.toContain('Preview as this client');
    expect(w.text()).toContain('Back to all clients');
    const tabs = w.findAll('.record-tabs a');
    expect(tabs.map((t) => t.text())).toEqual(['Sales', 'Client portal']);
    expect(tabs[1]!.attributes('aria-current')).toBe('page');
    expect(w.get('.tab-body').text()).toBe('portal tab');
  });

  it('the Sales tab of a client has the Preview link', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(200, record('client')));
    const w = await open(`/admin/records/${ORG}`);
    expect(w.text()).toContain('Preview as this client');
  });

  it('a lead has no portal tab yet', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(200, record('lead')));
    const w = await open(`/admin/records/${ORG}`);
    expect(w.find('.record-tabs').exists()).toBe(false);
    expect(w.text()).toContain('Back to contacts');
    expect(w.text()).not.toContain('Preview as this client');
    expect(w.get('.tab-body').text()).toBe('sales tab');
  });

  it('a lead whose deal is Won but who is not invited yet has no portal tab', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(200, { ...record('lead'), deals: [{ ...record('lead').deals[0], stage: 'won' }] }));
    const w = await open(`/admin/records/${ORG}`);
    expect(w.find('.record-tabs').exists()).toBe(false);
    expect(w.text()).toContain('Back to contacts');
  });

  it('old contact and client addresses land on the right tab', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(401, { error: 'not_signed_in' }));
    const land = async (path: string) => {
      const r = createRouter({ history: createMemoryHistory(), routes: appRouter.options.routes });
      await r.push(path);
      return r.currentRoute.value;
    };
    expect((await land(`/admin/contacts/${ORG}`)).name).toBe('admin-contact');
    expect((await land(`/admin/clients/${ORG}`)).name).toBe('admin-client');
    expect((await land(`/admin/clients/${ORG}#steps-heading`)).hash).toBe('#steps-heading');
    expect(appRouter.resolve('/admin/clients/new').name).toBe('admin-new-client');
    expect(appRouter.resolve(`/admin/contacts/${ORG}/invite`).name).toBe('admin-invite');
    expect(appRouter.resolve({ name: 'admin-client', params: { id: ORG } }).path).toBe(`/admin/records/${ORG}/portal`);
  });
});
