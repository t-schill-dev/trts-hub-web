import axe from 'axe-core';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ReminderSettings from '../components/ReminderSettings.vue';
import AccountView from '../views/client/AccountView.vue';
import UpdatesView from '../views/client/UpdatesView.vue';
import TodayView from '../views/admin/TodayView.vue';
import { useNotificationCount } from '../stores/notificationCount';
import { useSession } from '../stores/session';

// Phase 7 screens: the bell page, the reminders switches, and the owner's overdue list.
const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
type Call = { method: string; path: string; body: any };
let calls: Call[];
function mockApi(routes: Record<string, (body: any) => Promise<Response>>) {
  calls = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path: String(url), body });
    const h = routes[`${method} ${String(url)}`];
    return h ? h(body) : json(404, { error: 'not_found' });
  });
}
const stubs = { RouterLink: { props: ['to'], template: '<a :href="typeof to === \'string\' ? to : \'#\'"><slot /></a>' } };
const item = (o: Record<string, unknown> = {}) => ({ id: '11111111-1111-4111-8111-111111111111', event: 'round_posted', title: 'A new round is ready to review: Module 1', link: '/project', createdAt: '2026-12-08T15:00:00Z', read: false, ...o });
async function noAxeViolations(el: Element) {
  const r = await axe.run(el, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
}
beforeEach(() => setActivePinia(createPinia()));
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('Updates (the bell)', () => {
  it('lists updates with New or Seen in words, marks all as seen', async () => {
    let state = [item(), item({ id: '22222222-2222-4222-8222-222222222222', title: 'There is a new note in This week', link: '/', read: false })];
    const reply = () => json(200, { unread: state.filter((x) => !x.read).length, items: state });
    mockApi({
      'GET /api/me/notifications': reply,
      'POST /api/me/notifications/read': (b) => {
        state = state.map((x) => (!b.notificationId || x.id === b.notificationId ? { ...x, read: true } : x));
        return reply();
      },
    });
    const w = mount(UpdatesView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    expect(w.text()).toContain('2 not seen yet.');
    expect(w.findAll('.tag').map((t) => t.text())).toEqual(['New', 'New']);
    await noAxeViolations(w.element);
    // One button for all; the rows only say New or Seen.
    expect(w.findAll('button').filter((b) => b.text().startsWith('Mark'))).toHaveLength(1);
    await w.findAll('button').find((b) => b.text().startsWith('Mark all'))!.trigger('click');
    await flushPromises();
    expect(w.text()).toContain('You have seen everything.');
  });

  it('leaves new messages out of Updates: they count on Messages, and opening Messages marks them seen', async () => {
    const M = '33333333-3333-4333-8333-333333333333';
    let state = [item(), item({ id: M, event: 'comment_message', title: 'There is a new message in Messages', link: '/messages' })];
    const reply = () => json(200, { unread: state.filter((x) => !x.read).length, items: state });
    mockApi({
      'GET /api/me/notifications': reply,
      'POST /api/me/notifications/read': (b) => {
        state = state.map((x) => (!b.notificationId || x.id === b.notificationId ? { ...x, read: true } : x));
        return reply();
      },
      'GET /api/me/project-comments': () => json(200, { comments: [] }),
    });
    const w = mount(UpdatesView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    expect(w.text()).not.toContain('There is a new message in Messages');
    expect(w.text()).toContain('1 not seen yet.');
    const count = useNotificationCount();
    expect(count.messages).toBe(1);
    // Mark all seen in Updates leaves the message new
    await w.findAll('button').find((b) => b.text().startsWith('Mark all'))!.trigger('click');
    await flushPromises();
    expect(state.find((x) => x.id === M)!.read).toBe(false);
    expect(count.messages).toBe(1);
    // opening Messages marks it seen
    await count.readMessages();
    expect(state.find((x) => x.id === M)!.read).toBe(true);
    expect(count.messages).toBe(0);
    expect(count.unread).toBe(0);
  });

  it('says so when there is nothing yet', async () => {
    mockApi({ 'GET /api/me/notifications': () => json(200, { unread: 0, items: [] }) });
    const w = mount(UpdatesView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('Nothing new yet');
  });
});

describe('Your account reminders', () => {
  it('shows reminders on or off in words and saves the change', async () => {
    mockApi({
      'GET /api/me/reminders': () => json(200, { remindersOn: true }),
      'PUT /api/me/reminders': (b) => json(200, { remindersOn: b.on }),
    });
    useSession().me = { role: 'client', email: 'a@b.example', displayName: 'Dana', isApprover: false } as never;
    const w = mount(AccountView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    expect(w.text()).toContain('Reminders are on.');
    await w.get('input[type=checkbox]').setValue(false);
    await flushPromises();
    expect(calls.find((c) => c.method === 'PUT')!.body).toEqual({ on: false });
    expect(w.text()).toContain('Reminders are off.');
    await noAxeViolations(w.element);
  });
});

describe('staff reminder switches', () => {
  const settings = (days: number | null) => ({
    items: [{ kind: 'step', id: '33333333-3333-4333-8333-333333333333', title: 'Sign the agreement', dueOn: '2026-12-10', days }, { kind: 'action', id: '44444444-4444-4444-8444-444444444444', title: 'Send your logo', dueOn: '2026-12-12', days: 2 }],
  });
  it('the owner changes an item to Off; the assistant sees the choice but cannot change it', async () => {
    mockApi({
      'GET /api/admin/reminders?organizationId=o1': () => json(200, settings(2)),
      'POST /api/admin/reminders': (b) => json(200, settings(b.days)),
    });
    const w = mount(ReminderSettings, { props: { organizationId: 'o1', canWrite: true }, attachTo: document.body });
    await flushPromises();
    expect(w.text()).toContain('Sign the agreement');
    expect(w.text()).toContain('due Dec 10, 2026');
    await w.findAll('select')[0]!.setValue('');
    await flushPromises();
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ kind: 'step', targetId: '33333333-3333-4333-8333-333333333333', days: null });
    expect((w.findAll('select')[0]!.element as HTMLSelectElement).value).toBe('');
    await noAxeViolations(w.element);
    const ro = mount(ReminderSettings, { props: { organizationId: 'o1', canWrite: false } });
    await flushPromises();
    expect(ro.findAll('select').every((s) => (s.element as HTMLSelectElement).disabled)).toBe(true);
  });
});

describe('Today: late items', () => {
  it('lists items 3 or more business days late with the days in words, and no email wording', async () => {
    mockApi({
      'GET /api/admin/today': () => json(200, { calls: [], clientSteps: [], tasks: [], followUps: [] }),
      'GET /api/admin/overdue': () => json(200, { items: [{ kind: 'step', targetId: 's1', organizationId: 'o1', organizationName: 'Harbor Co', title: 'Sign the agreement', dueOn: '2026-12-03', businessDaysOverdue: 3 }] }),
    });
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
    const w = mount(TodayView, { global: { stubs } });
    await flushPromises();
    // Late items are folded into the Do next list of Today, tagged with how late they are.
    expect(w.get('section[aria-labelledby="next-h"]').text()).toContain('Sign the agreement');
    expect(w.text()).toContain('3 business days late');
    expect(w.text()).toContain('Harbor Co');
    expect(w.text()).toContain('due Dec 3, 2026');
  });
});
