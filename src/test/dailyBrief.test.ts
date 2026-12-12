import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import TodayView from '../views/admin/TodayView.vue';
import { useSession } from '../stores/session';

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const list = (items: { title: string; organization: string | null; at: string | null }[], count = items.length) => ({ count, items });
const empty = list([]);
const briefAnswer = (over: Record<string, unknown> = {}) => ({
  emailOn: false,
  brief: {
    waitingOnYou: { tasks: list([{ title: 'Call the printer', organization: 'Harbor', at: '2026-12-10' }]), steps: empty, followUps: empty, messages: list([{ title: 'New message', organization: 'Pine Camp', at: null }]) },
    waitingOnClients: { steps: list([{ title: 'Sign the agreement', organization: 'Harbor', at: '2026-12-14T15:00:00Z' }], 9), reviews: empty },
    dueSoon: { steps: empty, calls: empty },
  },
  ...over,
});
const stubs = { RouterLink: { template: '<a><slot /></a>' } };
let brief: () => Promise<Response>;

beforeEach(() => {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'assistant' };
  brief = () => json(briefAnswer());
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    const p = String(url);
    if (p === '/api/admin/daily-brief') return brief();
    if (p === '/api/admin/crm/today') return json({ tasks: [], followUps: [], calls: [], clientSteps: [] });
    if (p === '/api/admin/crm/todays-few') return json({ limit: 5, addedToday: 0, items: [] });
    if (p.startsWith('/api/admin/crm/contacts')) return json({ contacts: [] });
    return json({ events: [], items: [], overdue: [] });
  });
});
afterEach(() => vi.restoreAllMocks());

describe('the daily brief on Today', () => {
  it('shows what is waiting on you, on clients and coming up, with counts and "and N more"; nothing here is written by a client', async () => {
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    const card = w.get('.daily-brief');
    expect(card.get('h2').text()).toBe('Daily brief');
    expect(card.findAll('h3').map((h) => h.text())).toEqual(['Waiting on you', 'Waiting on clients', 'Coming up this week']);
    expect(card.text()).toContain('Call the printer');
    expect(card.text()).toContain('Harbor');
    expect(card.text()).toContain('Client messages to answer');
    expect(card.text()).toContain('and 8 more');
    expect(card.text()).toContain('Nothing here.'); // the "coming up" column is empty
    expect(card.text()).toContain('The morning email is off.');
    expect(card.text()).not.toMatch(/overdue|missing/i);
    const r = await axe.run(card.element as HTMLElement, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
    w.unmount();
  });

  it('says when the morning email is on', async () => {
    brief = () => json(briefAnswer({ emailOn: true }));
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    expect(w.get('.daily-brief').text()).toContain('This also arrives by email on weekday mornings.');
    w.unmount();
  });

  it('Today still loads when the brief cannot be read', async () => {
    brief = () => json({ error: 'unknown' }, 500);
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    expect(w.find('.daily-brief').exists()).toBe(false);
    expect(w.text()).toContain('Do next');
    w.unmount();
  });
});
