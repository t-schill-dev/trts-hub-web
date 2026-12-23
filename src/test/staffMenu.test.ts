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

  it('the phone bar holds Today, Pipeline, Contacts and Messages, with the rest under More', () => {
    expect(STAFF_TABS.map((i) => i.label)).toEqual(['Today', 'Pipeline', 'Organizations', 'Messages']);
    expect(STAFF_MORE.map((i) => i.label)).toContain('Settings');
  });

  it('the sidebar groups read Growth, Clients, Communication, then Finance, with Productivity (Today, Tasks, Calendar, Ask Claude) on top', () => {
    const groups = STAFF_MAIN.map((i) => i.group).filter((g, n, all) => all.indexOf(g) === n);
    expect(groups).toEqual(['Productivity', 'Growth', 'Clients', 'Communication', 'Finance']);
    expect(STAFF_MAIN.filter((i) => i.group === 'Productivity').map((i) => i.label)).toEqual(['Today', 'Tasks', 'Calendar', 'Ask Claude']);
    expect(STAFF_MAIN.filter((i) => i.group === 'Communication').map((i) => i.label)).toEqual(['Messages', 'Email']);
    expect(STAFF_MAIN.some((i) => i.planned)).toBe(false);
    expect(STAFF_MAIN.some((i) => i.name === 'admin-quick')).toBe(false); // folded into the Tasks page
    expect(STAFF_MAIN.find((i) => i.name === 'admin-tasks')!.icon).toBe('tasks');
    expect(STAFF_MAIN.filter((i) => i.group === 'Clients').map((i) => i.label)).toEqual(['Organizations', 'Projects']);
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
    expect(w.findAll('.section-link').map((a) => a.text())).toEqual(['Templates', 'Team and roles', 'Sign-in security', 'Follow-up timing', 'Automations', 'Email signatures', 'Claude', 'Coming later']);
    const later = (await import('../views/admin/SettingsView.vue')).default;
    const l = mount(later, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    expect(l.findAll('h2').map((h) => h.text())).toEqual(['Coming later']);
    expect(l.text()).toContain('Not built yet');
    for (const f of ['DefaultStepsView', 'TeamView', 'FollowUpTimingView', 'AutomationsView']) {
      const raw = (await import(`../views/admin/${f}.vue?raw`)).default as string;
      expect(raw).not.toContain('Back to settings');
    }
    const router = (await import('../router.ts?raw')).default as string;
    expect(router).toContain("path: '/admin/steps', redirect: { name: 'admin-templates', query: { section: 'onboarding' } }");
  });
});

describe('items the assistant cannot use are greyed out, not hidden', () => {
  const asRole = (staffRole: 'owner' | 'assistant') => {
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole };
  };
  const mountMore = async () => {
    const more = (await import('../views/admin/StaffMoreView.vue')).default;
    return mount(more, { global: { stubs: { RouterLink: { props: ['to'], template: '<a class="rl"><slot /></a>' } } } });
  };

  it('marks exactly the screens the service refuses to the assistant', () => {
    expect(STAFF_MAIN.filter((i) => i.ownerOnly).map((i) => i.label)).toEqual(['Ask Claude', 'Email', 'Reports']);
  });

  it('on the phone More page the assistant sees them greyed with the reason, and no link', async () => {
    setActivePinia(createPinia());
    asRole('assistant');
    const w = await mountMore();
    const off = w.findAll('.more-disabled');
    expect(off.map((e) => e.text())).toEqual(['Ask Claude Owner only', 'Email Owner only', 'Reports Owner only']);
    off.forEach((e) => expect(e.attributes('aria-disabled')).toBe('true'));
    expect(w.findAll('a.rl').some((a) => ['Ask Claude', 'Email', 'Reports'].includes(a.text()))).toBe(false);
    expect(w.findAll('a.rl').some((a) => a.text() === 'Invoices')).toBe(true);
  });

  it('the owner gets plain links for the same items', async () => {
    setActivePinia(createPinia());
    asRole('owner');
    const w = await mountMore();
    expect(w.findAll('.more-disabled')).toHaveLength(0);
    expect(w.findAll('a.rl').map((a) => a.text())).toEqual(expect.arrayContaining(['Ask Claude', 'Email', 'Reports']));
  });
});

describe('assistant sees owner-only buttons greyed out on the client page', () => {
  it('the source greys them out with a reason instead of removing them', async () => {
    const client = (await import('../views/admin/ClientView.vue?raw')).default as string;
    const contact = (await import('../views/admin/CrmContactView.vue?raw')).default as string;
    expect(client).toMatch(/disabled>Rename client \(owner only\)/);
    expect(client).toMatch(/disabled title="Only the owner can close a project"/);
    expect(client).toMatch(/disabled>Archive client<\/BaseButton>/);
    expect(contact).toMatch(/disabled title="Only the owner can add a person"/);
  });
});
