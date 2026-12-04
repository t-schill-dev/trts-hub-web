import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ContactQuickEdit from '../components/ContactQuickEdit.vue';
import CrmContactView from '../views/admin/CrmContactView.vue';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const ORG = '11111111-1111-4111-8111-111111111111';
const DEAL = '22222222-2222-4222-8222-222222222222';
const record = {
  organization: { id: ORG, name: 'Youth camp nonprofit', lifecycle: 'lead', source: 'Cal.com', origin: 'inbound', tags: [], createdAt: '2026-11-17T12:00:00Z', archivedAt: null },
  contacts: [],
  deals: [{ id: DEAL, title: 'Youth camp', need: null, stage: 'contacted', nextStep: 'Call Jordan', followUpOn: '2026-12-10', valueEstimate: null, wonAt: null, lostReason: null, proposalSentAt: null, proposalUrl: null }],
  timeline: [], portal: null, portalActivity: [],
};
const stubs = { RouterLink: { template: '<a><slot /></a>' } };
let posts: { path: string; body: any }[] = [];

beforeEach(() => {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'o@trts.example', needsSecondStep: false, staffRole: 'owner' };
  posts = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const path = String(url);
    if (init?.method === 'POST') { posts.push({ path, body: JSON.parse(String(init.body)) }); return json(200, { ok: true }); }
    if (path === `/api/admin/crm/contacts/${ORG}`) return json(200, record);
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());

describe('editing a contact', () => {
  it('quick edit from the list loads the deal and saves the follow-up', async () => {
    const w = mount(ContactQuickEdit, { props: { organizationId: ORG, name: 'Youth camp nonprofit' }, global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('Now: Contacted');
    expect(w.text()).toContain('category Lead');
    expect((w.get(`#qe-${ORG}-ns`).element as HTMLInputElement).value).toBe('Call Jordan');
    await w.get(`#qe-${ORG}-on`).setValue('2026-12-20');
    await w.get('form.qe-follow').trigger('submit');
    await flushPromises();
    expect(posts).toEqual([{ path: `/api/admin/crm/deals/${DEAL}/follow-up`, body: { followUpOn: '2026-12-20', nextStep: 'Call Jordan' } }]);
    expect(w.text()).toContain('Follow-up saved.');
    expect(w.emitted('changed')).toBeTruthy();
  });

  it('the Sales tab edits name, source and origin', async () => {
    const w = mount(CrmContactView, { props: { id: ORG }, global: { stubs } });
    await flushPromises();
    await w.findAll('button').find((b) => b.text() === 'Edit name, source and origin')!.trigger('click');
    await w.get('#d-name').setValue('');
    await w.get('.details-edit form').trigger('submit');
    await flushPromises();
    expect(posts).toEqual([]);
    expect(w.text()).toContain('Type the organization name.');
    await w.get('#d-name').setValue('Youth Camp Inc.');
    await w.get('#d-source').setValue('Referral');
    await w.get('#d-origin').setValue('outbound');
    await w.get('.details-edit form').trigger('submit');
    await flushPromises();
    expect(posts).toEqual([{ path: `/api/admin/crm/contacts/${ORG}/organization`, body: { name: 'Youth Camp Inc.', source: 'Referral', origin: 'outbound' } }]);
  });
});
