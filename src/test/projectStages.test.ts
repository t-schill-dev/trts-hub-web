import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProjectStagesView from '../views/admin/ProjectStagesView.vue';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const row = (x: object) => ({
  id: 'o1', name: 'Harbor Health', status: 'active', peopleLimit: 3, peopleActive: 1, notInvited: 0, projectId: 'p', projectName: 'Course',
  phase: 'onboarding', lastClientSignIn: null, codesThisMonth: 0, signInsThisMonth: 0, openSteps: 3, overdueSteps: 0, waitingOn: 'client',
  lastActivityAt: null, createdAt: '2026-11-12T15:00:00Z', archivedAt: null, ...x,
});
let urls: string[] = [];
beforeEach(() => {
  setActivePinia(createPinia());
  urls = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    urls.push(String(url));
    if (String(url) === '/api/admin/clients') return json(200, { clients: [
      row({}),
      row({ id: 'o2', name: 'Bay Food Bank', phase: 'project', waitingOn: 'owner', overdueSteps: 1 }),
      row({ id: 'o3', name: 'Camp Sunrise', status: 'draft' }),
      row({ id: 'o4', name: 'Old Co', archivedAt: '2026-11-10T00:00:00Z' }),
    ] });
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());
const stubs = { RouterLink: { template: '<a><slot /></a>' } };

describe('Project stages', () => {
  it('groups open client projects by the phase the client sees, with who has the ball', async () => {
    const w = mount(ProjectStagesView, { global: { stubs } });
    await flushPromises();
    const section = (id: string) => w.find(`section[aria-labelledby="ph-${id}"]`).text();
    expect(section('draft')).toContain('Camp Sunrise');
    expect(section('onboarding')).toContain('Harbor Health');
    expect(section('onboarding')).toContain('Onboarding · waiting on the client');
    expect(section('project')).toContain('Project · waiting on you · 1 overdue');
    expect(section('closed')).toContain('Nothing here.');
    expect(w.text()).not.toContain('Old Co'); // archived = past client
  });

  it('loads what the client sees only when asked', async () => {
    const w = mount(ProjectStagesView, { global: { stubs } });
    await flushPromises();
    expect(urls.some((u) => u.includes('/preview'))).toBe(false);
    await w.findAll('button').find((b) => b.text().includes('sees: Harbor Health'))!.trigger('click');
    await flushPromises();
    expect(urls.some((u) => u.startsWith('/api/admin/clients/o1/preview'))).toBe(true);
    // An eye icon with a tooltip, never a text button or an Add client button on this page.
    const eye = w.findAll('button').find((b) => b.text().includes('sees: Harbor Health'))!;
    expect(eye.classes()).toContain('icon-only');
    expect(eye.attributes('title')).toBeTruthy();
    expect(w.text()).not.toContain('Add client');
  });
});
