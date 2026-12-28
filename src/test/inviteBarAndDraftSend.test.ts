import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PortalInviteBar from '../components/PortalInviteBar.vue';
import DraftsCard from '../components/DraftsCard.vue';
import AddClientView from '../views/admin/AddClientView.vue';
import { site } from '../config/site';
import type { CrmRecord, StaffDraft } from '../contract';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const ORG = '11111111-1111-4111-8111-111111111111';
const stubs = { RouterLink: { template: '<a><slot /></a>' } };
const record = (people: { invitedAt: string | null; lastSignInAt: string | null }[] | null) => ({
  organization: { id: ORG, name: 'Youth camp', lifecycle: people ? 'client' : 'lead', archivedAt: null },
  contacts: [{ id: 'c1', name: 'Jordan P.', email: 'jordan@camp.example', isMain: true }],
  portal: people ? { status: 'active', people: people.map((p, i) => ({ name: `Person ${i}`, email: `p${i}@camp.example`, ...p })) } : null,
}) as unknown as CrmRecord;
const bar = (r: CrmRecord, isOwner = true) => mount(PortalInviteBar, { props: { record: r, isOwner }, global: { stubs } });
const SENT = '2026-12-01T12:00:00Z';

beforeEach(() => {
  setActivePinia(createPinia());
  vi.spyOn(globalThis, 'fetch').mockImplementation(() => json(404, { error: 'not_found' }));
});
afterEach(() => vi.restoreAllMocks());

describe('portal invite bar', () => {
  it('offers Invite to portal on a lead, to the owner only', async () => {
    expect(bar(record(null)).text()).toContain('Not invited to the portal yet');
    expect(bar(record(null)).text()).toContain('Invite to portal');
    expect(bar(record(null), false).text()).not.toContain('Invite to portal');
  });
  it('says whether the invite went out and who accepted', async () => {
    const none = bar(record([{ invitedAt: null, lastSignInAt: null }]));
    expect(none.text()).toContain('Invite not sent yet');
    expect(none.text()).toContain('Send invitations');
    const part = bar(record([{ invitedAt: SENT, lastSignInAt: SENT }, { invitedAt: SENT, lastSignInAt: null }]));
    expect(part.text()).toContain('Invite sent to 2, 1 accepted');
    const all = bar(record([{ invitedAt: SENT, lastSignInAt: SENT }]));
    expect(all.text()).toContain('Invite accepted by the only person');
    expect(all.text()).not.toContain('Resend invite');
  });
});

describe('sending a draft from the hub', () => {
  const draft = { id: 'd1', kind: 'welcome', organizationId: ORG, organizationName: 'Youth camp', projectId: null, title: 'Welcome Youth camp', subject: 'Welcome', body: 'Hello Jordan', details: {}, status: 'draft', createdAt: SENT } as StaffDraft;
  it('opens the message filled in, sends it, and marks the draft sent', async () => {
    const posted: unknown[] = [];
    vi.mocked(fetch).mockImplementation((url, init) => {
      const path = String(url);
      if (path.endsWith('/admin/email/send')) { posted.push(JSON.parse(String(init!.body))); return json(200, { threadId: 't1', messageId: 'm1' }); }
      if (path.includes('/admin/crm/')) return json(200, record(null));
      return json(404, { error: 'not_found' });
    });
    vi.spyOn(await import('../lib/adminApi').then((m) => m.adminApi), 'crmRecord').mockResolvedValue(record(null));
    vi.spyOn(await import('../lib/adminApi').then((m) => m.adminApi), 'mailSend').mockImplementation(async (b) => { posted.push(b); return { threadId: 't1' } as never; });
    const w = mount(DraftsCard, { props: { drafts: [draft], busy: '', canEdit: true, canSend: true }, global: { stubs } });
    await w.find('.mp-pick').trigger('click');
    await w.findAll('button').find((b) => b.text() === 'Send')!.trigger('click');
    await flushPromises();
    expect((w.get('input[aria-label="To"]').element as HTMLInputElement).value).toBe('jordan@camp.example');
    await w.get('form.compose').trigger('submit');
    await flushPromises();
    expect(posted[0]).toMatchObject({ to: ['jordan@camp.example'], subject: 'Welcome', body: 'Hello Jordan' });
    expect(w.emitted('resolve')).toEqual([['d1', 'sent']]);
  });
  it('has no Send button without a connected mailbox', async () => {
    const w = mount(DraftsCard, { props: { drafts: [draft], busy: '', canEdit: true, canSend: false }, global: { stubs } });
    await w.find('.mp-pick').trigger('click');
    expect(w.findAll('button').some((b) => b.text() === 'Send')).toBe(false);
    expect(w.text()).toContain('Connect the mailbox');
  });
});

describe('wizard links', () => {
  it('starts with the kickoff link filled in and links to PandaDoc and Mercury', async () => {
    const step = (linkSlot: string) => ({ type: 'external_link', title: linkSlot, forWhom: 'all', linkSlot, link: null });
    const { adminApi } = await import('../lib/adminApi');
    vi.spyOn(adminApi, 'getDefaultSteps').mockResolvedValue({ items: ['agreement', 'deposit_invoice', 'kickoff'].map(step) } as never);
    const w = mount(AddClientView, { global: { stubs } });
    await flushPromises();
    await w.get('#client-name').setValue('Youth camp');
    await w.get('form').trigger('submit');
    await w.get('#project-name').setValue('Course');
    await w.get('form').trigger('submit');
    await w.get('#contact-name-0').setValue('Jordan');
    await w.get('#contact-email-0').setValue('jordan@camp.example');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect((w.get('#link-kickoff').element as HTMLInputElement).value).toBe(site.kickoffCallUrl);
    expect(w.text()).toContain('Open PandaDoc');
    expect(w.text()).toContain('Open Mercury');
  });
});
