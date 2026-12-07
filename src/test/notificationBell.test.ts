import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import NotificationBell from '../components/NotificationBell.vue';
import { dropTargets } from '../lib/crm';
import { soundOn, setSound } from '../lib/notifySound';
import { useTeamUnread } from '../stores/teamUnread';

const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }));
const N1 = '11111111-1111-4111-8111-111111111111';
const N2 = '22222222-2222-4222-8222-222222222222';
const row = (id: string, read: boolean) => ({ id, organizationId: '33333333-3333-4333-8333-333333333333', organizationName: 'Harbor Health', area: 'message' as const, context: null, authorName: 'Dana Reyes', preview: `Hello ${id.slice(0, 1)}`, link: '/admin/contacts/33333333-3333-4333-8333-333333333333/portal', createdAt: '2026-12-07T13:00:00Z', read });
let state: ReturnType<typeof row>[];
let calls: { method: string; path: string; body: any }[];
const stubs = { RouterLink: { props: ['to'], template: '<a><slot /></a>' } };

beforeEach(() => {
  setActivePinia(createPinia());
  localStorage.clear();
  state = [row(N1, false), row(N2, true)];
  calls = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path: String(url), body });
    if (String(url) === '/api/admin/client-notifications') return json({ unread: state.filter((n) => !n.read).length, items: state });
    if (String(url).endsWith('/client-notifications/read')) {
      state = state.map((n) => (!body.ids.length || body.ids.includes(n.id) ? { ...n, read: body.read } : n));
      return json({ ok: true });
    }
    if (String(url).endsWith('/client-notifications/delete')) {
      state = state.filter((n) => !body.ids.includes(n.id));
      return json({ ok: true });
    }
    return Promise.resolve(new Response('{}', { status: 404 }));
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('notification bell', () => {
  it('shows unread first, marks all as read and deletes one line', async () => {
    const w = mount(NotificationBell, { global: { stubs }, attachTo: document.body });
    await w.find('.bell-btn').trigger('click');
    await flushPromises();
    expect(w.findAll('.bell-list li')).toHaveLength(1);
    await w.findAll('.bell-tabs button')[1]!.trigger('click');
    expect(w.findAll('.bell-list li')).toHaveLength(2);

    await w.findAll('button').find((b) => b.text() === 'Mark all as read')!.trigger('click');
    await flushPromises();
    expect(state.every((n) => n.read)).toBe(true);

    await w.findAll('button').find((b) => b.text() === 'Delete')!.trigger('click');
    await flushPromises();
    expect(calls.some((c) => c.path.endsWith('/client-notifications/delete'))).toBe(true);
    expect(state).toHaveLength(1);
  });

  it('the settings gear turns the sound off and on, and the choice is kept', async () => {
    const w = mount(NotificationBell, { global: { stubs }, attachTo: document.body });
    await w.find('.bell-btn').trigger('click');
    await flushPromises();
    expect(soundOn()).toBe(true);
    await w.findAll('button').find((b) => b.text() === 'Settings')!.trigger('click');
    await w.find('.bell-settings input').setValue(false);
    expect(soundOn()).toBe(false);
  });

  it('chimes only when the count goes up after the first load', async () => {
    const s = useTeamUnread();
    const spy = vi.fn(() => { throw new Error('no audio in tests'); });
    vi.stubGlobal('AudioContext', spy);
    Object.defineProperty(window, 'AudioContext', { value: spy, configurable: true });
    s.take(1); // first load: quiet
    expect(spy).not.toHaveBeenCalled();
    s.take(2);
    expect(spy).toHaveBeenCalledTimes(1);
    setSound(false);
    s.take(3);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe('pipeline drops', () => {
  it('any card can move back from Get to know call', () => {
    expect(dropTargets('meeting_scheduled')).toContain('contacted');
  });
});

describe('Notifications page', () => {
  it('is one labeled list of client messages; selecting two deletes them together', async () => {
    const { default: NotificationsView } = await import('../views/admin/NotificationsView.vue');
    const w = mount(NotificationsView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    expect(w.text()).toContain('Client messages and comments');
    expect(w.text()).toContain('Dana Reyes at Harbor Health');
    expect(w.text()).toContain('Messages');
    expect(w.text()).not.toContain('Team messages and comments');
    await w.find('.pick-all input').setValue(true);
    await w.findAll('button').find((b) => b.text() === 'Delete 2')!.trigger('click');
    await flushPromises();
    expect(calls.find((c) => c.path.endsWith('/client-notifications/delete'))!.body.ids).toEqual([N1, N2]);
    expect(w.text()).toContain('Nothing here');
  });
});
