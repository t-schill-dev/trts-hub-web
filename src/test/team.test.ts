import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MessagesView from '../views/admin/MessagesView.vue';
import TeamThread from '../components/TeamThread.vue';
import { useTeamUnread } from '../stores/teamUnread';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const ORG = '11111111-1111-4111-8111-111111111111';
const stubs = { RouterLink: { template: '<a><slot /></a>' } };
const msg = (id: string, over: Record<string, unknown> = {}) => ({
  id, body: 'Hello there', createdAt: '2026-11-24T15:00:00Z', authorRole: 'owner', authorEmail: 'o@trts.example',
  mine: false, mentionsMe: false, ...over,
});
const summary = { teamUnread: 2, mentionsUnread: 1, totalUnread: 3, records: [{ organizationId: ORG, organizationName: 'Youth camp nonprofit', unread: 1 }], staff: ['owner'] };

let posted: unknown[] = [];
let thread = [msg('m1'), msg('m2', { body: 'Call Jordan @assistant', mentionsMe: true })];

beforeEach(() => {
  setActivePinia(createPinia());
  posted = [];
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

  it('the unread store keeps its last count when a check fails', async () => {
    const s = useTeamUnread();
    await s.load();
    expect(s.total).toBe(3);
    vi.mocked(fetch).mockImplementationOnce(() => json(500, { error: 'server_error' }));
    await s.load();
    expect(s.total).toBe(3);
  });
});
