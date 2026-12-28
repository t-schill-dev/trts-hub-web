import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import RecordShell from '../views/admin/RecordShell.vue';
import AddClientView from '../views/admin/AddClientView.vue';
import DraftsCard from '../components/DraftsCard.vue';
import { useSession } from '../stores/session';
import { site } from '../config/site';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const ORG = '11111111-1111-4111-8111-111111111111';
const P1 = '44444444-4444-4444-8444-444444444441';
const P2 = '44444444-4444-4444-8444-444444444442';
const P3 = '44444444-4444-4444-8444-444444444443';
const record = (lifecycle: 'lead' | 'client', stage = 'won') => ({
  organization: { id: ORG, name: 'Youth camp nonprofit', lifecycle, source: null, origin: null, tags: [], createdAt: '2026-11-17T12:00:00Z', archivedAt: null, possibleDuplicateOf: null, possibleDuplicateName: null },
  contacts: [{ id: '33333333-3333-4333-8333-333333333333', name: 'Jordan P.', email: 'jordan@camp.example', title: null, phone: null, isMain: true, portalAccess: lifecycle === 'client' }],
  deals: [{ id: '22222222-2222-4222-8222-222222222222', title: 'Youth camp', need: null, stage, nextStep: null, followUpOn: null, valueEstimate: null, wonAt: null, lostReason: null, proposalSentAt: null, proposalUrl: null }],
  timeline: [],
  portal: lifecycle === 'lead' ? null : { status: 'active', projectName: 'Staff training', phase: 'onboarding', stepsDone: 0, stepsTotal: 3, waitingOnOwner: 0, people: [] },
  portalActivity: [],
});
const person = (id: string, displayName: string, email: string, over: Record<string, unknown> = {}) => ({
  id, email, displayName, active: true, invitedAt: null, lastInvitedAt: null, inviteCount: 0, lastSignInAt: null,
  codesThisMonth: 0, codesLastMonth: 0, signInsThisMonth: 0, signInsLastMonth: 0, ...over,
});
const clientPage = {
  organization: { id: ORG, name: 'Youth camp nonprofit', status: 'active', peopleLimit: 3, createdAt: '2026-11-17T12:00:00Z' },
  projects: [],
  people: [
    person(P1, 'Jordan P.', 'jordan@camp.example', { invitedAt: '2026-12-01T12:00:00Z', lastInvitedAt: '2026-12-01T12:00:00Z', inviteCount: 1, lastSignInAt: '2026-12-02T09:00:00Z' }),
    person(P2, 'Sam R.', 'sam@camp.example', { invitedAt: '2026-12-01T12:00:00Z', lastInvitedAt: '2026-12-03T12:00:00Z', inviteCount: 2 }),
    person(P3, 'Alex K.', 'alex@camp.example'),
  ],
  notes: [],
  activity: [],
};

let calls: { url: string; init?: RequestInit }[] = [];
let rec: unknown;
beforeEach(() => {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'o@trts.example', needsSecondStep: false, staffRole: 'owner' };
  calls = [];
  rec = record('client');
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const path = String(url);
    calls.push({ url: path, init });
    if (path === `/api/admin/organizations/${ORG}`) return json(200, rec);
    if (path === `/api/admin/organizations/${ORG}/project`) return json(200, clientPage);
    if (path === `/api/admin/organizations/${ORG}/invitations`) return json(200, { invitations: [{ personId: P3, result: 'sent' }] });
    if (path === `/api/admin/people/${P2}/invitation`) return json(200, { invitation: { personId: P2, result: 'sent' } });
    if (path === '/api/admin/templates/default') return json(200, { id: 'a', name: 'Default', stage: 'onboarding', updatedAt: '2026-11-17T12:00:00Z', items: [
      { type: 'external_link', forWhom: 'client_team', title: 'Sign the agreement', body: '', link: null, linkSlot: 'agreement', reminderDaysBefore: 2, startsOff: false },
      { type: 'external_link', forWhom: 'client_team', title: 'Pay the deposit', body: '', link: null, linkSlot: 'deposit_invoice', reminderDaysBefore: 2, startsOff: false },
      { type: 'external_link', forWhom: 'client_team', title: 'Book your kickoff', body: '', link: null, linkSlot: 'kickoff', reminderDaysBefore: 2, startsOff: false },
    ] });
    if (path === '/api/admin/signing-counter') return json(404, { error: 'not_found' });
    if (path === '/api/admin/email/signatures') return json(200, { signatures: [] });
    if (path === '/api/admin/email/send') return json(200, { ok: true, id: 'm1', threadId: 't1' });
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());

async function openRecord() {
  const Empty = { template: '<div />' };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/organizations', name: 'organizations', component: Empty },
      { path: '/admin/preview-client', name: 'admin-preview-client', component: Empty },
      { path: '/admin/organizations/:leadId/invite', name: 'organization-invite', component: Empty },
      { path: '/admin/organizations/:id', component: RecordShell, props: true, children: [
        { path: '', name: 'organization', component: Empty },
        { path: 'project', name: 'organization-project', component: Empty },
      ] },
    ],
  });
  await router.push(`/admin/organizations/${ORG}`);
  const w = mount({ template: '<router-view />' }, { global: { plugins: [router] } });
  await flushPromises();
  return w;
}

describe('portal invitation at the top of the organization page', () => {
  it('a lead has Invite to portal at the top, whatever the stage', async () => {
    rec = record('lead', 'contacted');
    const w = await openRecord();
    const box = w.get('.invite-status');
    expect(box.text()).toContain('Not invited yet');
    expect(box.get('a.button-link').text()).toContain('Invite to portal');
    expect(box.get('a.button-link').attributes('href')).toBe(`/admin/organizations/${ORG}/invite`);
  });

  it('a client shows each person: accepted, sent and waiting, or not invited', async () => {
    const w = await openRecord();
    const box = w.get('.invite-status');
    expect(box.text()).toContain('1 of 3 accepted');
    const rows = box.findAll('.invite-people li').map((r) => r.text());
    expect(rows[0]).toContain('Accepted: signed in');
    expect(rows[1]).toContain('Invitation sent');
    expect(rows[1]).toContain('(sent 2 times), not accepted yet');
    expect(rows[2]).toContain('Not invited yet');
  });

  it('Send invitations and Send again say whether the invitation went out', async () => {
    const w = await openRecord();
    await w.get('.invite-status').findAll('button').find((b) => b.text() === 'Send invitations')!.trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.url.endsWith('/invitations') && c.init?.method === 'POST')).toBe(true);
    expect(w.get('.invite-status [role=status]').text()).toContain('Invitation sent to 1 person');
    await w.get('.invite-status').findAll('button').find((b) => b.text().startsWith('Send again'))!.trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.url === `/api/admin/people/${P2}/invitation`)).toBe(true);
    expect(w.get('.invite-status [role=status]').text()).toBe('Invitation sent again to Sam R..');
  });

  it('staff without owner rights see the status but no buttons', async () => {
    useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' } as never;
    const w = await openRecord();
    expect(w.get('.invite-status').text()).toContain('1 of 3 accepted');
    expect(w.get('.invite-status').findAll('button')).toHaveLength(0);
  });
});

describe('links in the client wizard', () => {
  it('opens PandaDoc (or Documenso) and Mercury beside their fields, and fills in the kickoff call', async () => {
    const w = mount(AddClientView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    await w.get('#client-name').setValue('Camp');
    await w.find('form').trigger('submit');
    await flushPromises();
    await w.get('#project-name').setValue('Course');
    await w.find('form').trigger('submit');
    await flushPromises();
    await w.get('#contact-name-0').setValue('Jordan');
    await w.get('#contact-email-0').setValue('jordan@camp.example');
    await w.find('form').trigger('submit');
    await flushPromises();
    const links = w.findAll('a.button-link');
    const pandadoc = links.find((a) => a.text().includes('Open PandaDoc'))!;
    expect(pandadoc.attributes('href')).toBe(site.pandadocUrl);
    expect(pandadoc.attributes('target')).toBe('_blank');
    expect(links.find((a) => a.text().includes('Open Mercury'))!.attributes('href')).toBe(site.mercuryInvoicesUrl);
    expect((w.get('#link-kickoff').element as HTMLInputElement).value).toBe(site.kickoffCallUrl);
    expect(site.kickoffCallUrl).toMatch(/^https:\/\//);
    await w.get('input[name=signing-provider][value=documenso]').setValue(true);
    expect(w.findAll('a.button-link').some((a) => a.text().includes('Open Documenso'))).toBe(true);
  });
});

describe('sending a draft from the hub', () => {
  const draft = { id: 'd1', kind: 'welcome', organizationId: ORG, organizationName: 'Youth camp nonprofit', projectId: null, title: 'Welcome draft', subject: 'Welcome', body: 'Hello Jordan,', details: {}, status: 'draft', createdAt: '2026-12-08T15:00:00Z' } as const;

  it('Send opens the message addressed to the main contact and filled in; sending marks the draft sent', async () => {
    rec = record('client');
    const w = mount(DraftsCard, { props: { drafts: [draft], busy: '', canEdit: true, canSend: true }, global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    await w.get('button.mp-pick').trigger('click');
    await flushPromises();
    await w.findAll('[role=toolbar] button').find((b) => b.text() === 'Send')!.trigger('click');
    await flushPromises();
    const compose = w.get('form.compose');
    expect((compose.get('input[aria-label=To]').element as HTMLInputElement).value).toBe('jordan@camp.example');
    expect((compose.get('input[aria-label=Subject]').element as HTMLInputElement).value).toBe('Welcome');
    expect((compose.get('textarea').element as HTMLTextAreaElement).value).toBe('Hello Jordan,');
    await compose.trigger('submit');
    await flushPromises();
    const sent = calls.find((c) => c.url === '/api/admin/email/send')!;
    expect(JSON.parse(String(sent.init!.body))).toMatchObject({ to: ['jordan@camp.example'], subject: 'Welcome', body: 'Hello Jordan,' });
    expect(w.emitted('resolve')).toEqual([['d1', 'sent']]);
  });

  it('without the hub mailbox, Send opens Gmail addressed and filled in', async () => {
    const w = mount(DraftsCard, { props: { drafts: [draft], busy: '', canEdit: true, canSend: false }, global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    await w.get('button.mp-pick').trigger('click');
    await flushPromises();
    const gmail = w.findAll('[role=toolbar] a').find((a) => a.text().includes('Send from Gmail'))!;
    const href = new URL(gmail.attributes('href')!);
    expect(href.searchParams.get('to')).toBe('jordan@camp.example');
    expect(href.searchParams.get('su')).toBe('Welcome');
    expect(href.searchParams.get('body')).toBe('Hello Jordan,');
  });
});
