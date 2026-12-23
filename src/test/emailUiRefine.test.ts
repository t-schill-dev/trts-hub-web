import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routeLocationKey } from 'vue-router';
import EmailView from '../views/admin/EmailView.vue';
import { useSession } from '../stores/session';

// HTML mail in the reading pane, Templates, and Drafts with wording help (migration 0116).
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const stubs = { RouterLink: { template: '<a><slot /></a>' } };
const at = (tab?: string) => ({ stubs, provide: { [routeLocationKey as symbol]: { name: 'admin-email', query: tab ? { tab } : {} } }, mocks: { $router: { push: vi.fn() } } });
type Call = { path: string; method: string; body: unknown };
let calls: Call[];
let aiConfigured = true;

const threads = { mailbox: 'box@mail.example', lastSyncedAt: '2026-12-19T01:00:00Z', lastError: null, backfillDone: true, items: [{ id: 't1', subject: 'Camp course', snippet: 'Can we talk', lastAt: '2026-12-18T12:00:00Z', messageCount: 1, unread: false, starred: false, lastDirection: 'in', lastFromName: 'Jordan P', lastFromEmail: 'jordan@camp.example' }] };
const thread = { id: 't1', subject: 'Camp course', unread: false, starred: false, trashed: false, labels: [], messages: [{ id: 'm1', direction: 'in', fromName: 'Jordan P', fromEmail: 'jordan@camp.example', to: ['box@mail.example'], cc: [], subject: 'Camp course', body: 'plain', sentAt: '2026-12-18T12:00:00Z', attachments: 0 }] };
const draft = { id: 'd1', kind: 'welcome', organizationId: 'o1', organizationName: 'Camp Example', projectId: null, title: 'Welcome draft', subject: 'Welcome', body: 'Hello Jordan, this is a long welcome.', details: {}, status: 'draft', createdAt: '2026-12-08T15:00:00Z' };
const template = { id: '11111111-1111-4111-8111-111111111111', name: 'First outreach', category: '1 Lead idea', subject: 'A question about [ORG]', body: 'Hi [NAME],\n\nHello.' };

beforeEach(() => {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
  calls = [];
  aiConfigured = true;
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const u = String(url);
    const method = init?.method ?? 'GET';
    if (method !== 'GET') calls.push({ path: u, method, body: init?.body ? JSON.parse(String(init.body)) : null });
    if (u === '/api/admin/email/connection') return json({ connected: true, mailbox: 'box@mail.example', messagesTotal: 1 });
    if (u.startsWith('/api/admin/email/threads?')) return json(threads);
    if (u === '/api/admin/email/threads/t1') return json(thread);
    if (u === '/api/admin/email/threads/t1/html') return json({ messages: [{ id: 'm1', html: '<p>Hi <b>there</b></p><script>alert(1)</script><img src="https://t.test/p.gif">' }] });
    if (u === '/api/admin/email/signatures') return json({ signatures: [{ key: 'general', name: 'General', html: '<div><b>Saige Schill</b></div>', plain: 'Saige Schill' }, { key: 'friendly', name: 'Friendly', html: '<div>Saige</div>', plain: 'Saige' }] });
    if (u === '/api/admin/email/templates') return json({ templates: [template] });
    if (u === '/api/admin/drafts') return json({ drafts: [draft] });
    if (u === '/api/admin/drafts/d1/refine') return json({ body: 'Hello Jordan, welcome.' });
    if (u === '/api/admin/drafts/d1' && method === 'PUT') return json({ ok: true });
    if (u === '/api/admin/ai') return aiConfigured ? json({ configured: true, models: [], defaultModel: 'claude-haiku-5-5', maxTokens: 1500, monthCalls: 0, monthCostUsd: 0, drafts: [] }) : json({ configured: false, models: [], defaultModel: 'claude-haiku-5-5', maxTokens: 1500, monthCalls: 0, monthCostUsd: 0, drafts: [] });
    if (u === '/api/admin/email/labels') return json({ items: [] });
    if (u === '/api/admin/email/rules') return json({ items: [] });
    return json({ items: [], drafts: [] });
  });
});
afterEach(() => vi.restoreAllMocks());

describe('HTML mail', () => {
  it('shows the sender\'s formatting in a sandboxed frame, with scripts removed and web pictures held back', async () => {
    const w = mount(EmailView, { global: at(), attachTo: document.body });
    await flushPromises();
    await w.get('.thread').trigger('click');
    await flushPromises();
    const frame = w.get('iframe.frame');
    expect(frame.attributes('sandbox')).not.toContain('allow-scripts');
    const doc = frame.attributes('srcdoc')!;
    expect(doc).toContain('<b>there</b>');
    expect(doc).not.toContain('<script>alert');
    expect(doc).not.toContain('t.test');
    expect(w.text()).toContain('1 picture hidden');
    w.unmount();
  });
});

describe('Mail menu', () => {
  it('starts as a column of icons, and the button opens it and keeps it open', async () => {
    const w = mount(EmailView, { global: at(), attachTo: document.body });
    await flushPromises();
    expect(w.get('nav.mailnav').classes()).toContain('rail');
    await w.get('.thread').trigger('click');
    await flushPromises();
    expect(w.get('nav.mailnav').classes()).toContain('rail');
    await w.get('button.nav-toggle').trigger('click');
    expect(w.get('nav.mailnav').classes()).not.toContain('rail');
    w.unmount();
  });
});

describe('Signature', () => {
  it('shows the signature under the message and sends the chosen one', async () => {
    const w = mount(EmailView, { global: at(), attachTo: document.body });
    await flushPromises();
    await w.get('button[title="New message"]').trigger('click');
    await flushPromises();
    expect(w.get('.sigprev').text()).toContain('Saige Schill');
    await w.get('select[aria-label="Signature"]').setValue('friendly');
    expect(w.get('.sigprev').text()).toBe('Saige');
    await w.get('input[aria-label="To"]').setValue('jordan@camp.example');
    await w.get('input[aria-label="Subject"]').setValue('Hi');
    await w.get('textarea[aria-label="Message"]').setValue('Hello');
    await w.get('form.compose').trigger('submit');
    await flushPromises();
    const sent = calls.find((x) => x.path === '/api/admin/email/send');
    expect((sent!.body as { signature: string }).signature).toBe('friendly');
    w.unmount();
  });
});

describe('Templates', () => {
  it('lists the templates, and Use opens a new message filled in, warning about [BRACKETS]', async () => {
    const w = mount(EmailView, { global: at('templates'), attachTo: document.body });
    await flushPromises();
    expect(w.text()).toContain('First outreach');
    await w.get('button.mp-pick').trigger('click');
    expect((w.get('#tpl-body').element as HTMLTextAreaElement).value).toContain('Hi [NAME]');
    await w.findAll('button').find((b) => b.text().startsWith('Use in a new message'))!.trigger('click');
    await flushPromises();
    const form = w.get('form.compose');
    expect((form.get('input[aria-label="Subject"]').element as HTMLInputElement).value).toBe('A question about [ORG]');
    expect(form.text()).toContain('BRACKETS');
    w.unmount();
  });
  it('copies a template (subject and text) to the clipboard', async () => {
    const written: string[] = [];
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t: string) => { written.push(t); return Promise.resolve(); } }, configurable: true });
    const w = mount(EmailView, { global: at('templates'), attachTo: document.body });
    await flushPromises();
    await w.get('button.mp-pick').trigger('click');
    await w.findAll('button').find((b) => b.text().startsWith('Copy the subject and text'))!.trigger('click');
    await flushPromises();
    expect(written[0]).toContain('A question about [ORG]');
    expect(written[0]).toContain('Hi [NAME]');
    expect(w.text()).toContain('Copied');
    w.unmount();
  });
  it('saves a changed template with PUT', async () => {
    const w = mount(EmailView, { global: at('templates'), attachTo: document.body });
    await flushPromises();
    await w.get('button.mp-pick').trigger('click');
    await w.get('#tpl-name').setValue('First outreach v2');
    await w.findAll('button').find((b) => b.text().startsWith('Save template'))!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.method === 'PUT')).toMatchObject({ path: `/api/admin/email/templates/${template.id}`, body: { name: 'First outreach v2', subject: 'A question about [ORG]' } });
    w.unmount();
  });
});

describe('Drafts', () => {
  it('rewords with Claude, can undo, and saves only when asked', async () => {
    const w = mount(EmailView, { global: at('drafts'), attachTo: document.body });
    await flushPromises();
    await w.get('button.mp-pick').trigger('click');
    const text = () => (w.get('#draft-text').element as HTMLTextAreaElement).value;
    await w.findAll('button').find((b) => b.text().startsWith('Shorter'))!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.path.endsWith('/refine'))!.body).toEqual({ action: 'shorten', body: 'Hello Jordan, this is a long welcome.' });
    expect(text()).toBe('Hello Jordan, welcome.');
    expect(calls.some((c) => c.method === 'PUT')).toBe(false);
    await w.findAll('button').find((b) => b.text().startsWith('Undo'))!.trigger('click');
    expect(text()).toBe('Hello Jordan, this is a long welcome.');
    await w.findAll('button').find((b) => b.text().startsWith('Shorter'))!.trigger('click');
    await flushPromises();
    await w.findAll('button').find((b) => b.text().startsWith('Save changes'))!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.method === 'PUT')).toMatchObject({ path: '/api/admin/drafts/d1', body: { subject: 'Welcome', body: 'Hello Jordan, welcome.' } });
    w.unmount();
  });
  it('hides the Claude buttons until the API key is set on the server', async () => {
    aiConfigured = false;
    const w = mount(EmailView, { global: at('drafts'), attachTo: document.body });
    await flushPromises();
    await w.get('button.mp-pick').trigger('click');
    expect(w.find('[aria-label="Reword with Claude"]').exists()).toBe(false);
    expect(w.text()).not.toContain('Claude');
    w.unmount();
  });
  it('every action on a draft is an icon button (no visible words)', async () => {
    const w = mount(EmailView, { global: at('drafts'), attachTo: document.body });
    await flushPromises();
    await w.get('button.mp-pick').trigger('click');
    for (const b of w.get('.drafts-card').findAll('[role=toolbar] button')) {
      expect(b.classes()).toContain('icon-only');
      expect(b.find('svg').exists()).toBe(true);
      expect(b.find('.sr-only').exists()).toBe(true);
    }
    w.unmount();
  });
});

describe('Opening a conversation', () => {
  it('marks an unread conversation read at once, so it turns from bold to regular, and tells Gmail', async () => {
    const unreadThreads = { ...threads, items: [{ ...threads.items[0]!, unread: true }] };
    const fetchMock = vi.mocked(globalThis.fetch);
    const base = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation((url, init) => {
      const u = String(url);
      if (u.startsWith('/api/admin/email/threads?')) return json(unreadThreads);
      if (u === '/api/admin/email/threads/t1') return json({ ...thread, unread: true });
      if (u === '/api/admin/email/threads/t1/html') return json({ messages: [{ id: 'm1', html: null }] });
      return base(url, init);
    });
    const w = mount(EmailView, { global: at(), attachTo: document.body });
    await flushPromises();
    expect(w.get('.row').classes()).toContain('unread');
    await w.get('.thread').trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.path === '/api/admin/email/threads/t1/action' && (c.body as { action: string }).action === 'read')).toBe(true);
    expect(w.get('.row').classes()).not.toContain('unread');
    w.unmount();
  });

  it('turns web addresses in plain-text mail into links when there is no formatted version', async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    const base = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation((url, init) => {
      const u = String(url);
      if (u === '/api/admin/email/threads/t1') return json({ ...thread, messages: [{ ...thread.messages[0]!, body: 'Log in at https://account.example/domains.' }] });
      if (u === '/api/admin/email/threads/t1/html') return json({ messages: [{ id: 'm1', html: null }] });
      return base(url, init);
    });
    const w = mount(EmailView, { global: at(), attachTo: document.body });
    await flushPromises();
    await w.get('.thread').trigger('click');
    await flushPromises();
    const a = w.get('pre.body a');
    expect(a.attributes('href')).toBe('https://account.example/domains');
    expect(a.attributes('target')).toBe('_blank');
    w.unmount();
  });
});
