import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routeLocationKey } from 'vue-router';
import EmailView from '../views/admin/EmailView.vue';
import { useSession } from '../stores/session';

// The Email page shows the real link to the mailbox, not a fixed line.
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const global = { stubs: { RouterLink: { template: '<a><slot /></a>' } }, provide: { [routeLocationKey as symbol]: { name: 'admin-email', query: {} } } };

const threads = {
  mailbox: 'box@mail.example', lastSyncedAt: '2026-12-19T01:00:00Z', lastError: null, backfillDone: true,
  items: [{ id: 't1', subject: 'Camp course', snippet: 'Can we talk', lastAt: '2026-12-18T12:00:00Z', messageCount: 2, unread: true, starred: false, lastDirection: 'in', lastFromName: 'Jordan P', lastFromEmail: 'jordan@camp.example' }],
};
const thread = {
  id: 't1', subject: 'Camp course', unread: true, starred: false, trashed: false, labels: [] as string[],
  messages: [{ id: 'm1', direction: 'in', fromName: 'Jordan P', fromEmail: 'jordan@camp.example', to: ['box@mail.example'], cc: [], subject: 'Camp course', body: 'Hello <b>there</b>\nSecond line', sentAt: '2026-12-18T12:00:00Z', attachments: 1 }],
};

function boot(answer: () => Promise<Response>) {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    const u = String(url);
    if (u === '/api/admin/email/connection') return answer();
    if (u.startsWith('/api/admin/email/threads?')) return json(threads);
    if (u === '/api/admin/email/threads/t1') return json(thread);
    if (u === '/api/admin/email/threads/t1/action') return json({ ok: true });
    if (u === '/api/admin/email/labels') return json({ items: [{ id: 'Label_7', name: 'Camps' }] });
    if (u === '/api/admin/email/rules') return json({ items: [{ id: 'r1', name: '', field: 'from', value: '@camp.example', labelId: 'Label_7', star: true, markRead: false, skipInbox: false, enabled: true }] });
    if (u === '/api/admin/email/threads/t1/label') return json({ ok: true });
    if (u === '/api/admin/email/send') return json({ ok: true, id: 'sent1', threadId: 't1' });
    return json({ drafts: [] });
  });
}
beforeEach(() => undefined);
afterEach(() => vi.restoreAllMocks());

describe('email connection notice', () => {
  it('shows no connection notice at all when the mailbox is connected, and New message is on', async () => {
    boot(() => json({ connected: true, mailbox: 'box@mail.example', messagesTotal: 3 }));
    const w = mount(EmailView, { global });
    await flushPromises();
    expect(w.find('.notice').exists()).toBe(false);
    expect(w.text()).not.toContain('not connected');
    expect(w.get('.compose-btn').attributes('disabled')).toBeUndefined();
  });
  it('says Not connected, with the reason, when the API refuses', async () => {
    boot(() => json({ connected: false, error: 'gmail_refused' }, 502));
    const w = mount(EmailView, { global });
    await flushPromises();
    expect(w.get('.notice').text()).toContain('Mail is not connected here');
    expect(w.get('.notice').text()).toContain('gmail_refused');
    expect(w.get('.compose-btn').attributes('disabled')).toBeDefined();
  });
  it('the owner switch turns the connection off and on', async () => {
    let paused = false;
    boot(() => (paused ? json({ connected: false, available: true, paused: true, error: 'paused' }, 503) : json({ connected: true, mailbox: 'box@mail.example', messagesTotal: 3 })));
    const base = (globalThis.fetch as unknown as { getMockImplementation(): (u: string, i?: RequestInit) => Promise<Response> }).getMockImplementation();
    const posts: unknown[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
      if (String(url) === '/api/admin/email/connection' && init?.method === 'POST') {
        const b = JSON.parse(String(init.body)) as { enabled: boolean };
        posts.push(b); paused = !b.enabled;
        return json({ ok: true, enabled: b.enabled });
      }
      return base(String(url), init);
    });
    const w = mount(EmailView, { global });
    await flushPromises();
    const sw = w.get('#mail-conn');
    expect((sw.element as HTMLInputElement).checked).toBe(true);
    expect(w.get('.switch-state').text()).toBe('Connected');
    await sw.setValue(false);
    await flushPromises();
    expect(posts).toEqual([{ enabled: false }]);
    expect(w.get('.switch-state').text()).toBe('Off');
    expect(w.get('.compose-btn').attributes('disabled')).toBeDefined();
    await w.get('#mail-conn').setValue(true);
    await flushPromises();
    expect(posts).toEqual([{ enabled: false }, { enabled: true }]);
    expect(w.get('.switch-state').text()).toBe('Connected');
  });
  it('on QA, switching the mailbox on asks first and does nothing if declined', async () => {
    boot(() => json({ connected: false, available: true, paused: true, error: 'paused' }, 503));
    const base = (globalThis.fetch as unknown as { getMockImplementation(): (u: string, i?: RequestInit) => Promise<Response> }).getMockImplementation();
    const posts: unknown[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
      if (String(url) === '/api/health') return json({ ok: true, environment: 'uat' });
      if (String(url) === '/api/admin/email/connection' && init?.method === 'POST') { posts.push(JSON.parse(String(init.body))); return json({ ok: true, enabled: true }); }
      return base(String(url), init);
    });
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const w = mount(EmailView, { global });
    await flushPromises();
    await w.get('#mail-conn').setValue(true);
    await flushPromises();
    expect(ask).toHaveBeenCalledTimes(1);
    expect(String(ask.mock.calls[0]![0])).toContain('QA environment');
    expect(posts).toEqual([]);
    ask.mockReturnValue(true);
    await w.get('#mail-conn').setValue(true);
    await flushPromises();
    expect(posts).toEqual([{ enabled: true }]);
  });
  it('locks the switch when this environment has no Google sign-in', async () => {
    boot(() => json({ connected: false, available: false, error: 'not_configured' }, 503));
    const w = mount(EmailView, { global });
    await flushPromises();
    expect(w.get('#mail-conn').attributes('disabled')).toBeDefined();
    expect(w.text()).toContain('nothing to connect');
  });
  it('lists the conversations and shows one as plain text (no markup is run)', async () => {
    boot(() => json({ connected: true, mailbox: 'box@mail.example', messagesTotal: 3 }));
    const w = mount(EmailView, { global });
    await flushPromises();
    expect(w.get('.thread').text()).toContain('Jordan P');
    expect(w.get('.thread').text()).toContain('Camp course');
    await w.get('.thread').trigger('click');
    await flushPromises();
    expect(w.get('.body').text()).toContain('Hello <b>there</b>');
    expect(w.find('.body b').exists()).toBe(false);
    expect(w.text()).toContain('1 attachment. Open them in Gmail.');
  });

  const actions = () => (globalThis.fetch as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.filter((c) => String(c[0]).endsWith('/action')).map((c) => JSON.parse(String(c[1].body)).action);
  const mountConnected = async () => {
    boot(() => json({ connected: true, mailbox: 'box@mail.example', messagesTotal: 3 }));
    const w = mount(EmailView, { global });
    await flushPromises();
    return w;
  };
  it('stars from the list row and shows the star on', async () => {
    const w = await mountConnected();
    await w.get('.hover-actions button[aria-label="Add star"]').trigger('click');
    await flushPromises();
    expect(actions()).toEqual(['star']);
    expect(w.get('.hover-actions button[aria-label="Remove star"]').classes()).toContain('on');
  });
  it('opening an unread conversation marks it read, and Mark unread brings the list back', async () => {
    const w = await mountConnected();
    expect(w.get('.row').classes()).toContain('unread');
    await w.get('.thread').trigger('click');
    await flushPromises();
    expect(actions()).toEqual(['read']);
    expect(w.get('.row').classes()).not.toContain('unread');
    expect(w.get('.panes').classes()).toContain('split');
    await w.get('.actions button[title="Mark unread"]').trigger('click');
    await flushPromises();
    expect(actions()).toEqual(['read', 'unread']);
    expect(w.find('.reading').exists()).toBe(false);
    expect(w.get('.row').classes()).toContain('unread');
  });
  it('ticks a conversation with the checkbox and deletes the ticked ones together', async () => {
    const w = await mountConnected();
    expect(w.find('.row .star').exists()).toBe(false);
    await w.get('.row input.pick').setValue(true);
    expect(w.text()).toContain('1 selected');
    await w.get('.toolbar button[title="Delete selected"]').trigger('click');
    await flushPromises();
    expect(actions()).toEqual(['trash']);
    expect(w.find('.row').exists()).toBe(false);
  });
  it('has a Gmail-style left menu with Labels and a plus that opens the new folder box', async () => {
    const w = await mountConnected();
    const nav = w.get('nav[aria-label="Email sections"]');
    expect(nav.text()).toContain('Inbox');
    expect(nav.text()).toContain('Labels');
    expect(w.find('input[aria-label="New folder name"]').exists()).toBe(false);
    await nav.get('button[aria-label="New folder"]').trigger('click');
    expect(w.find('input[aria-label="New folder name"]').exists()).toBe(true);
  });
  const sendBodies = () => (globalThis.fetch as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.filter((c) => String(c[0]) === '/api/admin/email/send').map((c) => JSON.parse(String(c[1].body)));
  it('a new message is written from the pencil, and only goes out when Send is pressed', async () => {
    const w = await mountConnected();
    expect(w.find('form[aria-label="New message"]').exists()).toBe(false);
    await w.get('button[title="New message"]').trigger('click');
    const f = w.get('form[aria-label="New message"]');
    await f.get('input[aria-label="To"]').setValue('lee@camp.example, kim@camp.example');
    await f.get('input[aria-label="Subject"]').setValue('Hello');
    await f.get('textarea').setValue('Hi both');
    expect(sendBodies()).toEqual([]);
    await f.trigger('submit');
    await flushPromises();
    expect(sendBodies()).toEqual([{ to: ['lee@camp.example', 'kim@camp.example'], cc: [], subject: 'Hello', body: 'Hi both', attachmentIds: [] }]);
    expect(w.find('form[aria-label="New message"]').exists()).toBe(false);
  });
  it('a reply starts as a draft to the sender with Re: and names its conversation; a refusal is explained', async () => {
    const w = await mountConnected();
    await w.get('.thread').trigger('click');
    await flushPromises();
    await w.get('.actions button[title="Reply"]').trigger('click');
    const f = w.get('form[aria-label="Reply"]');
    expect((f.get('input[aria-label="To"]').element as HTMLInputElement).value).toBe('jordan@camp.example');
    expect(sendBodies()).toEqual([]);
    await f.get('textarea').setValue('Thanks');
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockImplementationOnce(() => json({ ok: false, error: 'do_not_contact' }, 409));
    await f.trigger('submit');
    await flushPromises();
    expect(w.get('[role=alert]').text()).toContain('Do not contact');
    await w.get('form[aria-label="Reply"]').trigger('submit');
    await flushPromises();
    expect(sendBodies().at(-1)).toMatchObject({ to: ['jordan@camp.example'], subject: 'Re: Camp course', body: 'Thanks', replyToThreadId: 't1' });
  });
  it('Select all ticks every conversation', async () => {
    const w = await mountConnected();
    await w.get('.toolbar input.pick').setValue(true);
    expect((w.get('.row input.pick').element as HTMLInputElement).checked).toBe(true);
  });
  it('Delete moves it to Trash and takes it off the list', async () => {
    const w = await mountConnected();
    await w.get('.thread').trigger('click');
    await flushPromises();
    await w.get('.actions button[title="Delete"]').trigger('click');
    await flushPromises();
    expect(actions()).toEqual(['read', 'trash']);
    expect(w.find('.row').exists()).toBe(false);
  });
  it('says so when Gmail has not allowed changes yet, and keeps the list as it was', async () => {
    const w = await mountConnected();
    (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
      if (String(url).endsWith('/action')) return json({ error: 'gmail_read_only' }, 502);
      return json(threads);
    });
    await w.get('.hover-actions button[aria-label="Add star"]').trigger('click');
    await flushPromises();
    expect(w.get('[role=alert]').text()).toContain('modify');
    expect(w.get('.hover-actions button[aria-label="Add star"]').classes()).not.toContain('on');
  });

  it('has Delete, Mark unread and star buttons on each row, and a way back to the full list', async () => {
    const w = await mountConnected();
    const hover = () => w.findAll('.hover-actions button');
    expect(hover().map((b) => b.attributes('aria-label'))).toEqual(['Delete', 'Mark read', 'Add star']);
    await hover()[1]!.trigger('click');
    await flushPromises();
    expect(actions()).toEqual(['read']);
    expect(hover()[1]!.attributes('aria-label')).toBe('Mark unread');
    await w.get('.thread').trigger('click');
    await flushPromises();
    await w.get('.toolbar button[title="Back to the full list"]').trigger('click');
    expect(w.find('.reading').exists()).toBe(false);
    await hover()[0]!.trigger('click');
    await flushPromises();
    expect(actions()).toEqual(['read', 'read', 'trash']); // the second read is opening the conversation (the fixture still says unread)
    expect(w.find('.row').exists()).toBe(false);
  });

  it('shows each folder as a tab, and a conversation can be added to a folder and taken out', async () => {
    const w = await mountConnected();
    expect(w.text()).toContain('Camps');
    expect(w.text()).toContain('Filters');
    await w.get('.thread').trigger('click');
    await flushPromises();
    const select = w.get('select[aria-label="Add to folder"]');
    await select.setValue('Label_7');
    await flushPromises();
    const calls = (globalThis.fetch as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.filter((c) => String(c[0]).endsWith('/label'));
    expect(JSON.parse(String(calls[0]![1].body))).toEqual({ labelId: 'Label_7', on: true });
    expect(w.get('.chip').text()).toContain('Camps');
    await w.get('.chip button').trigger('click');
    await flushPromises();
    expect(JSON.parse(String(calls.length ? (globalThis.fetch as any).mock.calls.filter((c: any) => String(c[0]).endsWith('/label'))[1][1].body : '{}'))).toEqual({ labelId: 'Label_7', on: false });
  });

  it('lists folders and filters on the Filters tab and adds a filter', async () => {
    boot(() => json({ connected: true, mailbox: 'box@mail.example', messagesTotal: 3 }));
    const w = mount(EmailView, { global: { ...global, provide: { [routeLocationKey as symbol]: { name: 'admin-email', query: { tab: 'rules' } } } } });
    await flushPromises();
    expect(w.text()).toContain('If the sender contains "@camp.example": put it in Camps, star it.');
    const submit = w.get('form.rule button[type=submit]');
    expect(submit.attributes('disabled')).toBeDefined();
    await w.get('form.rule input[aria-label="Text to look for"]').setValue('invoice');
    await w.get('form.rule input[type=checkbox]').setValue(true);
    await submit.trigger('submit');
    await flushPromises();
    const saved = (globalThis.fetch as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls.find((c) => String(c[0]) === '/api/admin/email/rules' && c[1]?.method === 'POST');
    expect(JSON.parse(String(saved![1].body))).toMatchObject({ field: 'from', value: 'invoice', star: true, labelId: null });
  });
});
