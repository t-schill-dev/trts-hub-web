import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

describe('the daily brief is merged into Today', () => {
  it('has no separate brief card; Clients, Contacts and Tasks hold what the brief used to list', async () => {
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    expect(w.find('.daily-brief').exists()).toBe(false);
    expect(w.findAll('h3.group-h').map((h) => h.text().replace(/\s*\d+$/, ''))).toEqual(['Clients', 'Pipeline', 'Tasks']);
    w.unmount();
  });

  it('does not call the brief at all, so Today loads even when it is down', async () => {
    brief = () => json({ error: 'unknown' }, 500);
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    expect(vi.mocked(fetch).mock.calls.map((c) => String(c[0]))).not.toContain('/api/admin/daily-brief');
    expect(w.text()).toContain('Clients');
    w.unmount();
  });
});
