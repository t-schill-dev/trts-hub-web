import { routeLocationKey } from 'vue-router';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import StaffLayout from '../components/StaffLayout.vue';
import StaffComingSoonView from '../views/admin/StaffComingSoonView.vue';
import { STAFF_BOTTOM, STAFF_MAIN, STAFF_MORE, STAFF_TABS } from '../components/staffMenu';
import { STAFF_COMING_SOON } from '../copy/staff';
import { router as realRouter } from '../router';
import { useSession } from '../stores/session';

const Empty = { template: '<div />' };

describe('staff menu', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('lists every planned item in the design order', async () => {
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [...STAFF_MAIN.map((i) => i.name), ...STAFF_BOTTOM.map((i) => i.name), 'admin-more'].map((n) => ({ path: `/${n}`, name: n, component: Empty })),
    });
    await router.push('/admin-pipeline');
    const w = mount(StaffLayout, { global: { plugins: [router] } });
    // Links only: the sign-out button is also a nav item but is not a link.
    const labels = w.findAll('.sidebar a.nav-item').map((a) => a.find('span').text());
    expect(labels).toEqual([
      'Today', 'Calendar', 'Pipeline', 'Funnel', 'Contacts', 'Marketing', 'All clients', 'All projects', 'Notifications', 'Invoices', 'Books', 'Reports', 'Messages', 'Email',
      'Settings', 'Preview client view',
    ]);
    const headings = w.findAll('.sidebar .group-label').map((h) => h.text());
    expect(headings).toEqual(['Sales', 'Clients', 'Finance', 'Team', 'Planned']);
    // Unbuilt items are marked, in words, as not built yet.
    expect(w.findAll('.sidebar a.nav-item.planned').map((a) => a.find('span').text())).toEqual(['Email']);
    expect(w.find('.sidebar a.nav-item.planned').text()).toContain('Soon');
  });

  it('the phone bar holds Today, Pipeline, Contacts and Messages, with the rest under More', () => {
    expect(STAFF_TABS.map((i) => i.label)).toEqual(['Today', 'Pipeline', 'Contacts', 'Messages']);
    expect(STAFF_MORE.map((i) => i.label)).toContain('All clients');
    expect(STAFF_MORE.map((i) => i.label)).toContain('Settings');
  });

  it('every menu item has a route', () => {
    for (const i of [...STAFF_MAIN, ...STAFF_BOTTOM, ...STAFF_MORE]) expect(realRouter.hasRoute(i.name)).toBe(true);
  });

  it('unbuilt areas say plainly that they are not built yet', () => {
    const w = mount(StaffComingSoonView, {
      props: { area: 'preview-client' },
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
    });
    expect(w.text()).toContain('Not built yet');
    expect(w.text()).toContain(STAFF_COMING_SOON['preview-client']!.parts[0]!);
  });
});

describe('settings', () => {
  it('Settings is one page with a bar of its pages on top; each page keeps its address and has no back link', async () => {
    const shell = (await import('../views/admin/SettingsShell.vue')).default;
    const w = mount(shell, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' }, RouterView: { template: '<div />' } }, provide: { [routeLocationKey as symbol]: { name: 'admin-team' } } } });
    expect(w.get('h1').text()).toBe('Settings');
    expect(w.findAll('.section-link').map((a) => a.text())).toEqual(['Default onboarding steps', 'Team and roles', 'Sign-in security', 'Follow-up timing', 'Automations', 'Coming later']);
    const later = (await import('../views/admin/SettingsView.vue')).default;
    const l = mount(later, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    expect(l.findAll('h2').map((h) => h.text())).toEqual(['Coming later']);
    expect(l.text()).toContain('Not built yet');
    for (const f of ['DefaultStepsView', 'TeamView', 'FollowUpTimingView', 'AutomationsView']) {
      const raw = (await import(`../views/admin/${f}.vue?raw`)).default as string;
      expect(raw).not.toContain('Back to settings');
    }
    const router = (await import('../router.ts?raw')).default as string;
    expect(router).toContain("path: '/admin/steps', redirect: { name: 'admin-steps' }");
  });
});
