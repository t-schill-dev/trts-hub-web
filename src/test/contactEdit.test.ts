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
  organization: { id: ORG, name: 'Youth camp nonprofit', lifecycle: 'lead', source: 'Cal.com', origin: 'inbound', tags: [], createdAt: '2026-11-17T12:00:00Z', archivedAt: null, possibleDuplicateOf: null, possibleDuplicateName: null },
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

describe('people on the Sales tab', () => {
  it('lists people as rows and sets the main contact only with the tick', async () => {
    record.contacts = [
      { id: 'c1', name: 'Jordan P.', email: 'jordan@camp.example', title: 'Director', phone: null, isMain: false, portalAccess: false },
      { id: 'c2', name: 'Sam Lee', email: null, title: null, phone: '555-0100', isMain: true, portalAccess: false },
    ] as any;
    try {
      const w = mount(CrmContactView, { props: { id: ORG }, global: { stubs } });
      await flushPromises();
      const rows = w.findAll('table.people-table tbody tr');
      expect(rows).toHaveLength(2);
      expect(rows[0]!.text()).toContain('Director');
      expect(rows[0]!.text()).not.toContain('Main contact');
      expect(rows[1]!.text()).toContain('Main contact');
      // Edit Jordan, tick Main contact, save: the tick is sent.
      await rows[0]!.findAll('button').find((b) => b.text().startsWith('Edit'))!.trigger('click');
      const box = w.get('#person-form input[type="checkbox"]');
      expect((box.element as HTMLInputElement).checked).toBe(false);
      await box.setValue(true);
      await w.get('#person-form').trigger('submit');
      await flushPromises();
      expect(posts).toEqual([{ path: `/api/admin/crm/contacts/${ORG}/people/c1`, body: { name: 'Jordan P.', email: 'jordan@camp.example', title: 'Director', phone: '', isMain: true } }]);
      // A new person is not main unless ticked.
      posts = [];
      await w.findAll('button').find((b) => b.text() === 'Add a person')!.trigger('click');
      await w.get('#pf-name').setValue('Riley');
      await w.get('#person-form').trigger('submit');
      await flushPromises();
      expect(posts).toEqual([]); // email is required
      expect(w.text()).toContain('Type their email');
      await w.get('#pf-email').setValue('riley@camp.example');
      await w.get('#person-form').trigger('submit');
      await flushPromises();
      expect(posts[0]!.body).toMatchObject({ email: 'riley@camp.example', isMain: false });
    } finally {
      record.contacts = [];
    }
  });
});

describe('category follows the stage', () => {
  it('maps every stage of a lead to the category shown on the board and the Contacts tabs', async () => {
    const { categoryOf, CATEGORY_LABEL, BOARD_GROUPS } = await import('../lib/crm');
    const label = (stage: Parameters<typeof categoryOf>[1]) => CATEGORY_LABEL[categoryOf('lead', stage)];
    expect(['to_contact', 'contacted', 'meeting_scheduled'].map((s) => label(s as never))).toEqual(['Lead', 'Lead', 'Lead']);
    expect(label('in_conversation')).toBe('Opportunity');
    expect(label('proposal_sent')).toBe('Opportunity');
    expect(label('won')).toBe('Client');
    expect(label('nurture')).toBe('Later');
    expect(label('lost')).toBe('Lost');
    // The board groups agree with the tag for every stage they show.
    for (const g of BOARD_GROUPS) for (const s of g.stages) expect(categoryOf('lead', s)).toBe(g.category);
    // Clients and past clients keep their category whatever the deal stage.
    expect(categoryOf('client', 'nurture')).toBe('client');
    expect(categoryOf('past_client', 'won')).toBe('past_client');
  });
});

describe('stage buttons', () => {
  it('clicking a stage moves the deal; Lost asks for a reason first', async () => {
    const StageButtons = (await import('../components/StageButtons.vue')).default;
    const w = mount(StageButtons, { props: { id: 'd1', stage: 'contacted', name: 'Camp' } });
    const chip = (text: string) => w.findAll('button.chip').find((b) => b.text().includes(text))!;
    expect(chip('Contacted').attributes('aria-pressed')).toBe('true');
    await chip('Qualified').trigger('click');
    expect(w.emitted('move')).toEqual([['in_conversation']]);
    await chip('Lost').trigger('click');
    expect(w.emitted('move')).toHaveLength(1);
    expect(w.text()).toContain('Why is it lost?');
    await w.get('form.lost-reason').trigger('submit');
    expect(w.emitted('move')![1]).toEqual(['lost', 'Not a fit']);
  });

  it('read only shows the stages without buttons', async () => {
    const StageButtons = (await import('../components/StageButtons.vue')).default;
    const w = mount(StageButtons, { props: { id: 'd1', stage: 'won', name: 'Camp', readOnly: true } });
    expect(w.findAll('button')).toHaveLength(0);
    expect(w.get('[aria-current="step"]').text()).toContain('Won');
  });
});
