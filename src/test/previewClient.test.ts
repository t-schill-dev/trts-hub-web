import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PreviewClientView from '../views/admin/PreviewClientView.vue';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const ORG = '11111111-1111-4111-8111-111111111111';
const PERSON = '22222222-2222-4222-8222-222222222222';

const preview = {
  organizationName: 'Harbor Health',
  people: [{ id: PERSON, name: 'Dana R.', email: 'dana@harbor.example' }],
  personId: PERSON,
  overview: null,
  steps: { phase: 'onboarding', steps: [] },
};

function routerAt(query: Record<string, string>) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/preview-client', name: 'admin-preview-client', component: PreviewClientView },
      { path: '/admin', name: 'admin', component: { template: '<p />' } },
      { path: '/admin/clients/:id', name: 'organization-project', component: { template: '<p />' } },
    ],
  });
  router.push({ name: 'admin-preview-client', query });
  return router;
}

let urls: string[] = [];
beforeEach(() => {
  setActivePinia(createPinia());
  urls = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    urls.push(String(url));
    if (String(url).startsWith(`/api/admin/organizations/${ORG}/preview`)) return json(200, preview);
    if (String(url) === '/api/admin/projects') return json(200, { clients: [] });
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());

describe('Preview client view', () => {
  it('asks for a client first and loads nothing', async () => {
    const router = routerAt({});
    await router.isReady();
    const w = mount(PreviewClientView, { global: { plugins: [router] } });
    await flushPromises();
    expect(w.text()).toContain('Choose a client');
    expect(urls.some((u) => u.includes('/preview'))).toBe(false);
  });

  it('shows whose view it is, with no buttons that act for the client', async () => {
    const router = routerAt({ client: ORG });
    await router.isReady();
    const w = mount(PreviewClientView, { global: { plugins: [router] } });
    await flushPromises();
    expect(urls).toContain(`/api/admin/organizations/${ORG}/preview`);
    expect(w.text()).toContain('Previewing as Dana R.');
    expect(w.text()).toContain('Harbor Health');
    expect(w.findAll('button')).toHaveLength(0);
  });
});
