import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import StaffLayout from '../components/StaffLayout.vue';
import StaffComingSoonView from '../views/admin/StaffComingSoonView.vue';
import { STAFF_BOTTOM, STAFF_MAIN, STAFF_MORE } from '../components/staffMenu';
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
    const labels = w.findAll('.sidebar .nav-list:first-of-type .nav-item').map((a) => a.text());
    expect(labels).toEqual(['Today', 'Pipeline', 'Contacts', 'Clients', 'Messages', 'Funnel', 'Settings']);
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
