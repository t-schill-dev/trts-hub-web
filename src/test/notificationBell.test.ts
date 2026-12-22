import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import NotificationBell from '../components/NotificationBell.vue';
import { useTeamUnread } from '../stores/teamUnread';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const item = (id: string, kind: string, body: string) => ({ id, kind, projectId: 'p1', organizationId: 'o1', organizationName: 'Harbor Health', projectName: 'Course', area: kind === 'comment' ? 'step' : 'message', context: null, body, createdAt: '2026-12-21T15:00:00Z', authorName: 'Dana', read: false, done: false, waiting: true, taskId: null, dueOn: null });

beforeEach(() => {
  setActivePinia(createPinia());
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    if (String(url).startsWith('/api/admin/inbox/items')) {
      return json(200, { tabs: { all: 2, comments: 1, messages: 1, tasks: 0 }, filters: { open: 2, unread: 2, waiting: 1, done: 0 }, items: [item('a', 'message', 'Can we move the call?'), item('b', 'comment', 'Use another example')] });
    }
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());

describe('notification bell', () => {
  it('shows the unread count and a dropdown of new items that link into Messages', async () => {
    useTeamUnread().notifications = 2;
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/admin/messages', name: 'admin-messages', component: { template: '<p>m</p>' } }] });
    const w = mount(NotificationBell, { global: { plugins: [router] }, attachTo: document.body });
    await flushPromises();
    expect(w.get('.bell-count').text()).toContain('2');
    expect(w.find('.bell-pop').exists()).toBe(false);
    await w.get('.bell-btn').trigger('click');
    const links = w.findAll('.bell-pop a').map((a) => a.attributes('href'));
    expect(links).toContain('/admin/messages?project=p1');
    expect(links).toContain('/admin/messages?project=p1&tab=comments');
    expect(links).toContain('/admin/messages?view=unread');
    expect(w.text()).toContain('Can we move the call?');
    w.unmount();
  });
});
