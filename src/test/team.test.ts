import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import MessagesView from '../views/admin/MessagesView.vue';
import TeamThread from '../components/TeamThread.vue';
import { useTeamUnread } from '../stores/teamUnread';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const ORG = '11111111-1111-4111-8111-111111111111';
const stubs = { RouterLink: { template: '<a><slot /></a>' } };
const msg = (id: string, over: Record<string, unknown> = {}) => ({
  id, body: 'Hello there', createdAt: '2026-11-24T15:00:00Z', authorRole: 'owner', authorEmail: 'o@trts.example',
  mine: false, mentionsMe: false, reactions: [], ...over,
});
const GENERAL = '22222222-2222-4222-8222-222222222222';
const PROPOSALS = '33333333-3333-4333-8333-333333333333';
const summary = {
  teamUnread: 2, mentionsUnread: 1, totalUnread: 3,
  channels: [
    { id: GENERAL, name: 'General', isGeneral: true, unread: 1, mentions: 1 },
    { id: PROPOSALS, name: 'Proposals', isGeneral: false, unread: 1, mentions: 0 },
  ],
  records: [{ organizationId: ORG, organizationName: 'Youth camp nonprofit', unread: 1 }], staff: ['owner'] };

let posted: unknown[] = [];
let thread = [msg('m1'), msg('m2', { body: 'Call Jordan @assistant', mentionsMe: true })];

beforeEach(() => {
  setActivePinia(createPinia());
  posted = [];
  thread = [msg('m1'), msg('m2', { body: 'Call Jordan @assistant', mentionsMe: true })];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const u = String(url);
    if (u === '/api/admin/team/summary') return json(200, summary);
    if (u.startsWith('/api/admin/team/messages') && init?.method === 'POST') {
      posted.push(JSON.parse(String(init.body)));
      thread = [...thread, msg('m3', { body: 'On it', mine: true, authorRole: 'assistant' })];
      return json(201, { ok: true });
    }
    if (u.startsWith('/api/admin/team/messages')) return json(200, { messages: thread, previousReadAt: '2026-11-24T14:30:00Z' });
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());

const asRole = (staffRole: 'owner' | 'assistant') => {
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole };
};
const requests = () => vi.mocked(fetch).mock.calls.map((c) => `${(c[1] as RequestInit | undefined)?.method ?? 'GET'} ${String(c[0])}`);

describe('reactions', () => {
  it('shows reactions with who added them, adds one from the picker, and takes yours off', async () => {
    thread = [msg('m1', { reactions: [{ emoji: '👍', count: 2, mine: true, by: ['owner', 'assistant'] }] })];
    const reacted: string[] = [];
    const base = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation((url, init) => {
      if (String(url).endsWith('/reactions')) { reacted.push(`${url} ${init?.body}`); return json(200, { reacted: true }); }
      return base(url, init);
    });
    const w = mount(TeamThread, { props: { channelId: GENERAL, label: 'Messages' }, attachTo: document.body });
    await flushPromises();
    const chip = w.find('button.reaction[aria-pressed]');
    expect(chip.attributes('aria-label')).toContain('2 reactions from Owner and Assistant');
    expect(chip.attributes('aria-pressed')).toBe('true');
    await chip.trigger('click');
    await w.find('button.add').trigger('click');
    await w.find('button[aria-label="React with 🎉"]').trigger('click');
    await flushPromises();
    expect(reacted).toEqual(['/api/admin/team/messages/m1/reactions {"emoji":"👍"}', '/api/admin/team/messages/m1/reactions {"emoji":"🎉"}']);
    const r = await axe.run(w.element as HTMLElement, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
    w.unmount();
  });
});

describe('channels', () => {
  it('lists the channels with unread counts and opens General first', async () => {
    const w = mount(MessagesView, { global: { stubs } });
    await flushPromises();
    const nav = w.find('nav[aria-label=Channels]');
    expect(nav.text()).toContain('# General');
    expect(nav.text()).toContain('# Proposals');
    expect(nav.find('[aria-current=true]').text()).toContain('General');
    expect(requests()).toContain(`GET /api/admin/team/messages?channelId=${GENERAL}`);
  });

  it('opens another channel and posts into it', async () => {
    const w = mount(MessagesView, { global: { stubs } });
    await flushPromises();
    await w.findAll('.channel-btn').find((b) => b.text().includes('Proposals'))!.trigger('click');
    await flushPromises();
    expect(requests()).toContain(`GET /api/admin/team/messages?channelId=${PROPOSALS}`);
    await w.find('textarea').setValue('Draft is ready');
    await w.find('.compose').trigger('submit');
    await flushPromises();
    expect(posted).toEqual([{ body: 'Draft is ready', channelId: PROPOSALS }]);
  });

  it('has no automated accessibility findings, for the owner with the archive question open', async () => {
    asRole('owner');
    const w = mount(MessagesView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    await w.findAll('.channel-item')[1]!.trigger('contextmenu');
    await w.findAll('button').find((b) => b.text() === 'Remove')!.trigger('click');
    const r = await axe.run(w.element as HTMLElement, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
    w.unmount();
  });

  it('the assistant cannot create, rename or archive channels, but can mute one', async () => {
    asRole('assistant');
    const w = mount(MessagesView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).not.toContain('New channel');
    await w.findAll('.channel-item')[1]!.trigger('contextmenu');
    // The assistant's menu only has Mute: no Rename or Remove.
    expect(w.findAll('.channel-menu button').map((b) => b.text())).toEqual(['Mute']);
  });

  it('the owner makes a channel, renames one, and archives one after confirming; General cannot be archived', async () => {
    asRole('owner');
    const calls: string[] = [];
    const base = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation((url, init) => {
      const u = String(url);
      if (u === '/api/admin/team/channels' && init?.method === 'POST') { calls.push(`POST ${init.body}`); return json(201, { id: PROPOSALS }); }
      if (u.startsWith('/api/admin/team/channels/')) { calls.push(`${init?.method} ${u} ${init?.body ?? ''}`.trim()); return json(200, { ok: true }); }
      return base(url, init);
    });
    const w = mount(MessagesView, { global: { stubs } });
    await flushPromises();
    await w.findAll('.channel-item')[0]!.trigger('contextmenu');
    expect(w.findAll('button').some((b) => b.text() === 'Rename')).toBe(true);
    expect(w.findAll('button').some((b) => b.text() === 'Remove')).toBe(false); // General cannot be removed
    await w.findAll('.channel-item')[0]!.trigger('contextmenu'); // closes it again

    await w.findAll('button').find((b) => b.text() === 'New channel')!.trigger('click');
    await w.find('#new-channel').setValue('Clients');
    await w.find('.channel-form').trigger('submit');
    await flushPromises();
    expect(calls).toContain('POST {"name":"Clients"}');

    await w.findAll('.channel-more')[1]!.trigger('click');
    await w.findAll('button').find((b) => b.text() === 'Rename')!.trigger('click');
    await w.find('#rename-channel').setValue('Client proposals');
    await w.find('.channel-form').trigger('submit');
    await flushPromises();
    expect(calls).toContain(`PATCH /api/admin/team/channels/${PROPOSALS} {"name":"Client proposals"}`);

    await w.findAll('.channel-more')[1]!.trigger('click');
    await w.findAll('button').find((b) => b.text() === 'Remove')!.trigger('click');
    expect(w.text()).toContain('Its messages are kept');
    expect(calls.some((c) => c.startsWith('DELETE'))).toBe(false); // nothing happens until confirmed
    await w.findAll('button').find((b) => b.text() === 'Yes, remove it')!.trigger('click');
    await flushPromises();
    expect(calls).toContain(`DELETE /api/admin/team/channels/${PROPOSALS} {}`);
  });

  it('says so in plain words when the channel name is taken', async () => {
    asRole('owner');
    const base = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation((url, init) =>
      String(url) === '/api/admin/team/channels' && init?.method === 'POST' ? json(409, { error: 'channel_exists' }) : base(url, init));
    const w = mount(MessagesView, { global: { stubs } });
    await flushPromises();
    await w.findAll('button').find((b) => b.text() === 'New channel')!.trigger('click');
    await w.find('#new-channel').setValue('Proposals');
    await w.find('.channel-form').trigger('submit');
    await flushPromises();
    expect(w.find('[role=alert]').text()).toContain('already exists');
  });
});

describe('team messages', () => {
  it('the Messages page shows the chat, who wrote what, a mention, and unread comments on contacts', async () => {
    const w = mount(MessagesView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('Call Jordan @assistant');
    expect(w.text()).toContain('Mentions you');
    expect(w.text()).toContain('New messages');
    expect(w.text()).toContain('Youth camp nonprofit');
    expect(w.text()).toContain('1 unread');
  });

  it('sends a message to the chat, then shows it as yours', async () => {
    const w = mount(TeamThread, { props: { label: 'Team chat' } });
    await flushPromises();
    await w.find('textarea').setValue('On it');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(posted).toEqual([{ body: 'On it' }]);
    expect(w.text()).toContain('You');
    expect(w.find('textarea').element.value).toBe('');
  });

  it('comments on a contact are sent and loaded for that contact', async () => {
    const w = mount(TeamThread, { props: { organizationId: ORG, label: 'Team comments' } });
    await flushPromises();
    await w.find('textarea').setValue('Wants Thursday');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(posted).toEqual([{ body: 'Wants Thursday', organizationId: ORG }]);
    const urls = vi.mocked(fetch).mock.calls.map((c) => String(c[0]));
    expect(urls).toContain(`/api/admin/team/messages?organizationId=${ORG}`);
  });

  it('keeps the text when sending fails', async () => {
    const w = mount(TeamThread, { props: { label: 'Team chat' } });
    await flushPromises();
    vi.mocked(fetch).mockImplementationOnce(() => json(500, { error: 'server_error' }));
    await w.find('textarea').setValue('Do not lose me');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(w.find('[role=alert]').exists()).toBe(true);
    expect(w.find('textarea').element.value).toBe('Do not lose me');
  });

  it('counts unread email for the owner only, and adds it to the menu total', async () => {
    const s = useTeamUnread();
    const real = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation((url, init) => (String(url) === '/api/admin/email/unread' ? json(200, { unread: 4 }) : real(url, init)));
    await s.load();
    expect(s.emailTotal).toBe(0);
    await s.load(true);
    expect(s.emailTotal).toBe(4);
    expect(s.total).toBe(7);
  });
  it('flags an email connection problem for the owner only', async () => {
    const s = useTeamUnread();
    const real = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation((url, init) => (String(url) === '/api/admin/email/connection' ? json(502, { error: 'bad_gateway' }) : real(url, init)));
    await s.load();
    expect(s.emailProblem).toBe(false);
    await s.load(true);
    expect(s.emailProblem).toBe(true);
  });
  it('the unread store keeps its last count when a check fails', async () => {
    const s = useTeamUnread();
    await s.load();
    expect(s.total).toBe(3);
    vi.mocked(fetch).mockImplementationOnce(() => json(500, { error: 'server_error' }));
    await s.load();
    expect(s.total).toBe(3);
  });
});
