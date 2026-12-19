import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routeLocationKey } from 'vue-router';
import MailLeads from '../components/MailLeads.vue';
import EmailView from '../views/admin/EmailView.vue';
import { useSession } from '../stores/session';
import { useTeamUnread } from '../stores/teamUnread';

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const stubs = { RouterLink: { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' } };
const item = (over: Record<string, unknown> = {}) => ({
  email: 'sam@school.example', name: 'Sam Roe', status: 'pending', auto: false, score: 5, reasons: ['Mentions training or eLearning', 'Asks a question'],
  threadId: 't9', subject: 'Training course for our staff?', snippet: 'Can we talk about rates', firstSeenAt: '2026-12-19T01:00:00Z', decidedAt: null, organizationId: null, ...over,
});
let posts: any[] = [];
let waiting: any[] = [];
let decided: any[] = [];

function boot() {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
  posts = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const u = String(url);
    if (u === '/api/admin/email/leads?state=pending') return json({ pending: waiting.length, items: waiting });
    if (u === '/api/admin/email/leads?state=decided') return json({ pending: waiting.length, items: decided });
    if (u === '/api/admin/email/leads/decide') {
      const body = JSON.parse(String(init?.body));
      posts.push(body);
      return json(body.action === 'add' ? { status: 'lead', organizationId: 'o1' } : { status: 'pending' });
    }
    if (u === '/api/admin/email/unread') return json({ unread: 2, leads: Math.max(waiting.length - posts.length, 0) });
    if (u === '/api/admin/email/connection') return json({ mailbox: 'box@mail.example' });
    if (u.startsWith('/api/admin/email/threads?')) return json({ mailbox: 'box@mail.example', lastSyncedAt: null, lastError: null, backfillDone: true, items: [] });
    if (u === '/api/admin/email/labels' || u === '/api/admin/email/rules') return json({ items: [] });
    if (u.includes('/staff-drafts') || u.includes('/drafts')) return json({ drafts: [] });
    return json({});
  });
}
beforeEach(() => {
  waiting = [item(), item({ email: 'lee@club.example', name: '', score: 2, reasons: ['Asks a question'], subject: 'Hi', snippet: '' })];
  decided = [item({ email: 'old@x.example', status: 'not_lead', decidedAt: '2026-12-18T10:00:00Z' }), item({ email: 'won@x.example', status: 'lead', organizationId: 'o9' })];
});
afterEach(() => vi.restoreAllMocks());

describe('the Leads decision panel', () => {
  it('lists each waiting sender with the reasons and the help line', async () => {
    boot();
    const w = mount(MailLeads, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('Nothing is added until you press Add.');
    expect(w.findAll('.card')).toHaveLength(2);
    expect(w.get('.card').text()).toContain('Mentions training or eLearning');
    expect(w.get('.card').text()).toContain('sam@school.example');
  });
  it('Add opens the names, then posts them and takes the card off with a link to the lead', async () => {
    boot();
    const w = mount(MailLeads, { global: { stubs } });
    await flushPromises();
    await w.get('.card button[aria-label="Add as lead"]').trigger('click');
    expect((w.get('input').element as HTMLInputElement).value).toBe('Sam Roe');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(posts).toEqual([{ email: 'sam@school.example', action: 'add', organizationName: 'Sam Roe', contactName: 'Sam Roe' }]);
    expect(w.findAll('.card')).toHaveLength(1);
    expect(w.get('.done').text()).toContain('Added sam@school.example');
    expect(w.get('.done a').attributes('data-to')).toContain('o1');
  });
  it('Not a lead and Block post those actions', async () => {
    boot();
    const w = mount(MailLeads, { global: { stubs } });
    await flushPromises();
    await w.get('.card button[aria-label="Not a lead"]').trigger('click');
    await flushPromises();
    await w.get('.card button[aria-label="Block sender"]').trigger('click');
    await flushPromises();
    expect(posts.map((p) => p.action)).toEqual(['not_lead', 'block']);
    expect(w.text()).toContain('No one is waiting.');
  });
  it('Decided lists the rest with a status, and Reopen sends it back', async () => {
    boot();
    const w = mount(MailLeads, { global: { stubs } });
    await flushPromises();
    await w.findAll('.switch button')[1]!.trigger('click');
    await flushPromises();
    expect(w.text()).toContain('Not a lead');
    expect(w.text()).toContain('Added as a lead');
    await w.get('.card button[aria-label="Reopen"]').trigger('click');
    await flushPromises();
    expect(posts).toEqual([{ email: 'old@x.example', action: 'reopen' }]);
    expect(w.findAll('.card')).toHaveLength(1);
  });
});

describe('the Leads menu item', () => {
  it('shows the waiting count and opens the panel', async () => {
    boot();
    const route = { name: 'admin-email', query: { tab: 'leads' } };
    const w = mount(EmailView, { global: { stubs, provide: { [routeLocationKey as symbol]: route } } });
    await flushPromises();
    await useTeamUnread().refreshEmail();
    await flushPromises();
    const nav = w.get('nav[aria-label="Email sections"]');
    expect(nav.text()).toContain('Leads');
    expect(nav.text()).toContain('2 waiting');
    expect(w.find('.leads').exists()).toBe(true);
  });
});
