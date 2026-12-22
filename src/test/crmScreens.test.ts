import { flushPromises, mount } from '@vue/test-utils';
import { routeLocationKey } from 'vue-router';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CrmPipelineView from '../views/admin/CrmPipelineView.vue';
import CrmContactView from '../views/admin/CrmContactView.vue';
import ClientStageMirror from '../components/ClientStageMirror.vue';
import { useSession } from '../stores/session';
import { portalStageText } from '../lib/crm';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

const ORG = '11111111-1111-4111-8111-111111111111';
const DEAL = '22222222-2222-4222-8222-222222222222';
const card = { dealId: DEAL, organizationId: ORG, organizationName: 'Youth camp nonprofit', stage: 'to_contact', contactName: 'Jordan P.', contactEmail: 'jordan@camp.example', proposalSentAt: null, valueEstimate: null, lostReason: null, source: 'Cal.com', followUpOn: null, nextStep: null, lifecycle: 'lead', portalStage: null };
const record = {
  organization: { id: ORG, name: 'Youth camp nonprofit', lifecycle: 'lead', source: 'Cal.com', origin: 'inbound', tags: [], createdAt: '2026-11-17T12:00:00Z', archivedAt: null, possibleDuplicateOf: null, possibleDuplicateName: null },
  contacts: [{ id: '33333333-3333-4333-8333-333333333333', name: 'Jordan P.', email: null, title: null, phone: null, isMain: true, portalAccess: false }],
  deals: [{ id: DEAL, title: 'Youth camp nonprofit', need: null, stage: 'to_contact', nextStep: null, followUpOn: null, valueEstimate: null, wonAt: null, lostReason: null, proposalSentAt: null, proposalUrl: null }],
  timeline: [{ id: 1, kind: 'lead_created', title: 'Lead created', body: null, createdAt: '2026-11-17T12:00:00Z' }],
  portal: null,
  portalActivity: [],
};

beforeEach(() => {
  setActivePinia(createPinia());
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    const path = String(url);
    if (path === '/api/admin/pipeline/board') return json(200, { cards: [card] });
    if (path.startsWith('/api/admin/organizations/')) return json(200, record);
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());

const stubs = { RouterLink: { template: '<a><slot /></a>' } };
function as(role: 'owner' | 'assistant') {
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: role };
}

describe('CRM screens by role', () => {
  it('the owner sees Add from Contacts, the Move to menu and the note form', async () => {
    as('owner');
    const board = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    expect(board.text()).toContain('Youth camp nonprofit');
    expect(board.text()).toContain('Add from Contacts');
    expect(board.text()).not.toContain('Add lead');
    expect(board.find('select[id^="mv-"]').exists()).toBe(true);

    const rec = mount(CrmContactView, { props: { id: ORG }, global: { stubs } });
    await flushPromises();
    // The note form is on the Comments and timeline part, one click away in the bar.
    expect(rec.findAll('.section-link').map((a) => a.text())).toEqual(['Overview', 'Proposal', 'Comments and timeline']);
    // The danger zone is the last section of the Overview, open, for the owner only.
    const danger = rec.get('details.fold[open] #remove-heading');
    expect(danger.text()).toBe('Danger zone');
    const folds = rec.findAll('details.fold');
    expect(folds[folds.length - 1]!.find('#remove-heading').exists()).toBe(true);
    const notes = mount(CrmContactView, { props: { id: ORG }, global: { stubs, provide: { [routeLocationKey as symbol]: { query: { tab: 'notes' } } } } });
    await flushPromises();
    expect(notes.find('#note').exists()).toBe(true);
    // The stages are buttons on the record: no Move to menu there.
    expect(rec.find('select[id^="mv-"]').exists()).toBe(false);
    expect(rec.findAll('.stage-buttons button.chip').length).toBeGreaterThan(5);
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
      if (path === '/api/admin/pipeline/board') return json(200, { cards: [{ ...card, stage: 'proposal_sent' }] });
      return json(404, { error: 'not_found' });
    });
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const board = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    expect(board.text()).toContain('Proposal not sent yet');
    expect(board.text()).not.toContain('Proposal sent');
    const send = board.findAll('button').find((b) => b.text().startsWith('Send'))!;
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
      if (path === '/api/admin/pipeline/board') return json(200, { cards: [card] });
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
    expect(board.text()).not.toContain('Add from Contacts');
    expect(board.find('select[id^="mv-"]').exists()).toBe(false);

    const rec = mount(CrmContactView, { props: { id: ORG }, global: { stubs } });
    await flushPromises();
    expect(rec.text()).toContain('Read-only access');
    expect(rec.find('#note').exists()).toBe(false);
    expect(rec.find('select[id^="mv-"]').exists()).toBe(false);
    expect(rec.findAll('.stage-buttons button').length).toBe(0);
  });

  it('a client leaves the pipeline once added, and the contact record shows the stage the client sees in their portal', async () => {
    as('owner');
    const PERSON = '44444444-4444-4444-8444-444444444444';
    const step = (id: string, title: string, state: string) => ({
      id, type: 'acknowledge', title, body: '', link: null, linkSlot: null, state, forYou: true, signingProvider: null,
      completedAt: null, completedByName: null, lockedByTitle: null, lockedBySlot: null, items: [],
    });
    const preview = {
      organizationName: 'Youth camp nonprofit',
      people: [{ id: PERSON, name: 'Jordan P.', email: 'jordan@camp.example' }],
      personId: PERSON,
      overview: {
        project: { name: 'Staff training course', phase: 'onboarding', organizationName: 'Youth camp nonprofit', isApprover: true },
        nextStep: { id: 's2', title: 'Sign the Services Agreement', body: '', type: 'acknowledge', link: null, linkSlot: null, state: 'not_started', signingProvider: null },
        approverStep: null, stepsDone: 1, stepsTotal: 3,
        waitingOnYou: [], waitingOnApprover: [],
        waitingOnOwner: [{ id: 's3', title: 'Course material review', type: 'acknowledge', linkSlot: null }],
        contact: { name: 'Owner', title: 'Founder', email: 'hello@example.com' },
      },
      steps: { phase: 'onboarding', steps: [step('s1', 'Welcome', 'done'), step('s2', 'Sign the Services Agreement', 'not_started'), step('s3', 'Course material review', 'waiting_on_owner')] },
    };
    const portalStage = { status: 'active', phase: 'onboarding', waitingOn: 'client', openSteps: 2, overdueSteps: 0 };
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockImplementation((url: unknown) => {
      const path = String(url);
      if (path === '/api/admin/pipeline/board') return json(200, { cards: [{ ...card, stage: 'won', lifecycle: 'client', portalStage }] });
      if (path.startsWith(`/api/admin/organizations/${ORG}/preview`)) return json(200, preview);
      if (path.startsWith('/api/admin/organizations/')) return json(200, {
        ...record,
        organization: { ...record.organization, lifecycle: 'client' },
        deals: [{ ...record.deals[0], stage: 'won' }],
        portal: { status: 'active', projectName: 'Staff training course', phase: 'onboarding', stepsDone: 1, stepsTotal: 3, waitingOnOwner: 1, people: [] },
      });
      return json(404, { error: 'not_found' });
    });

    const board = mount(CrmPipelineView, { global: { stubs } });
    await flushPromises();
    // a client added to the portal has left the pipeline (it lives in Clients)
    expect(board.text()).not.toContain('Youth camp nonprofit');

    const rec = mount(CrmContactView, { props: { id: ORG }, global: { stubs } });
    await flushPromises();
    expect(rec.text()).toContain('Project tab');
    // The stage the client sees is shown on the Project tab.
    const mirror = mount(ClientStageMirror, {
      props: { organizationId: ORG, phase: 'onboarding', stepsDone: 1, stepsTotal: 3 },
      slots: { onboarding: '<p>Onboarding steps go here</p>', project: '<p>Project work goes here</p>' },
    });
    await flushPromises();
    expect(mirror.text()).toContain('1 of 3 steps done');
    expect(mirror.text()).toContain('Waiting on the client');
    // The stage the work is in starts open and is marked as now; the others are one click away.
    expect(mirror.find('.tl[data-state="active"]').text()).toContain('Onboarding');
    expect(mirror.text()).toContain('Onboarding steps go here');
    expect(mirror.text()).not.toContain('Project work goes here');
    // The timeline is the navigation: the stage the work is in shows first; click another to render it.
    const nav = mirror.findAll('.timeline-h button');
    expect(nav.map((h) => h.attributes('aria-pressed'))).toEqual(['true', 'false', 'false']);
    expect(mirror.findAll('.timeline-h .tl').map((t) => t.attributes('data-state'))).toEqual(['active', 'later', 'later']);
    await nav[1]!.trigger('click');
    expect(mirror.text()).toContain('Project work goes here');
    expect(mirror.text()).not.toContain('Onboarding steps go here');
    await mirror.setProps({ phase: 'project', partsDone: 2, partsTotal: 5 });
    expect(mirror.findAll('.timeline-h .tl').map((t) => t.attributes('data-state'))).toEqual(['completed', 'active', 'later']);
    expect(mirror.text()).toContain('2 of 5 deliverables approved');
  });

  it('says the portal stage in a few words for every state', () => {
    const ps = (x: object) => ({ status: 'active', phase: 'onboarding', waitingOn: null, openSteps: 0, overdueSteps: 0, ...x }) as never;
    expect(portalStageText(null)).toBe('');
    expect(portalStageText(ps({ status: 'draft' }))).toBe('Portal not sent yet');
    expect(portalStageText(ps({ waitingOn: 'owner', overdueSteps: 2 }))).toBe('Onboarding · waiting on you · 2 overdue');
    expect(portalStageText(ps({}))).toBe('Onboarding · all steps done');
    expect(portalStageText(ps({ phase: 'project', waitingOn: 'client' }))).toBe('Project · waiting on the client');
    expect(portalStageText(ps({ phase: null }))).toBe('No open project');
  });
});
