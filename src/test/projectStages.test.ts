import { flushPromises, mount } from '@vue/test-utils';
import axe from 'axe-core';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProjectStagesView from '../views/admin/ProjectStagesView.vue';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const KEYS = ['contract_signed', 'intake_received', 'kickoff_done', 'first_deliverable_shared', 'invoice_paid'];
const ms = (done: boolean[]) => KEYS.map((key, i) => ({ key, done: !!done[i], doneOn: done[i] ? '2026-12-01T10:00:00Z' : null }));
const row = (x: object) => ({
  projectId: 'p1', organizationId: 'o1', clientName: 'Harbor Health', projectName: 'Course', phase: 'onboarding', clientStatus: 'active',
  nextStep: 'Send your brand files', waitingOn: 'client', openSteps: 3, overdueSteps: 0, lastActivityAt: '2026-12-02T10:00:00Z', milestones: ms([true]), ...x,
});
const rows = [
  row({}),
  row({ projectId: 'p2', organizationId: 'o2', clientName: 'Bay Food Bank', phase: 'project', waitingOn: 'owner', nextStep: 'Review the plan', overdueSteps: 2, lastActivityAt: '2026-11-20T10:00:00Z', milestones: ms([true, true, true]) }),
  row({ projectId: 'p3', organizationId: 'o3', clientName: 'Camp Sunrise', waitingOn: null, nextStep: null, lastActivityAt: null, milestones: ms([]) }),
];
let urls: string[] = [];
const mounted: { unmount(): void }[] = [];
async function mountView(path = '/admin/projects') {
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/admin/projects', component: ProjectStagesView },
    { path: '/admin/records/:id/portal', name: 'organization-project', component: { template: '<div />' } },
  ] });
  await router.push(path);
  await router.isReady();
  const w = mount(ProjectStagesView, { global: { plugins: [router] }, attachTo: document.body });
  await flushPromises();
  mounted.push(w);
  return { w, router };
}
beforeEach(() => {
  setActivePinia(createPinia());
  urls = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    urls.push(String(url));
    if (String(url).startsWith('/api/admin/projects/overview')) return json(200, { projects: String(url).includes('activeOnly=0') ? [...rows, row({ projectId: 'p4', clientName: 'Old Co', phase: 'closed', waitingOn: null, nextStep: null })] : rows });
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount());
  vi.restoreAllMocks();
});

describe('Projects overview', () => {
  it('reads every project in one call and shows one row each, with real headers', async () => {
    const { w } = await mountView();
    expect(urls.filter((u) => u.includes('overview'))).toEqual(['/api/admin/projects/overview?activeOnly=1']);
    expect(urls).toHaveLength(1); // no call per row
    expect(w.findAll('tbody tr')).toHaveLength(3);
    expect(w.findAll('thead th').map((h) => h.text().replace(/[↕↑↓]/g, '').trim())).toEqual(['Client', 'Phase', 'Next step', 'Waiting on', 'Last activity', 'Contract signed', 'Intake received', 'Kickoff done', 'First deliverable shared', 'Invoice paid']);
    expect(w.findAll('tbody th[scope="row"]')).toHaveLength(3);
  });

  it('says who has the ball in words with a mark, never red, and milestones as Done or Not yet in words', async () => {
    const { w } = await mountView();
    const bay = w.findAll('tbody tr').find((r) => r.text().includes('Bay Food Bank'))!;
    expect(bay.text()).toContain('Waiting on you');
    expect(bay.text()).toContain('2 steps are past its date');
    expect(bay.find('.wait-mark .dot').attributes('aria-hidden')).toBe('true');
    const cells = bay.findAll('.ms-cell').map((c) => c.text());
    expect(cells.map((t) => (t.includes('Done') ? 'done' : t))).toEqual(['done', 'done', 'done', 'Not yet', 'Not yet']);
    const harbor = w.findAll('tbody tr').find((r) => r.text().includes('Harbor Health'))!;
    expect(harbor.text()).toContain('Waiting on the client');
    expect(w.html()).not.toMatch(/tag-overdue|late/i);
    const camp = w.findAll('tbody tr').find((r) => r.text().includes('Camp Sunrise'))!;
    expect(camp.text()).toContain('Nothing open');
    expect(camp.text()).toContain('None yet');
  });

  it('sorts by last activity by default, and by the Waiting on header when clicked', async () => {
    const { w } = await mountView();
    const names = () => w.findAll('tbody th a').map((a) => a.text());
    expect(names()).toEqual(['Harbor Health', 'Bay Food Bank', 'Camp Sunrise']);
    const waitingHead = w.findAll('thead .th-sort').find((b) => b.text().startsWith('Waiting on'))!;
    await waitingHead.trigger('click');
    await flushPromises();
    expect(w.findAll('thead th[aria-sort]').some((h) => h.attributes('aria-sort') !== 'none')).toBe(true);
    expect(names()).toHaveLength(3);
  });

  it('has Active only on by default; switching it off asks for everything', async () => {
    const { w, router } = await mountView();
    const sw = w.get('input[role="switch"]');
    expect((sw.element as HTMLInputElement).checked).toBe(true);
    await sw.setValue(false);
    await flushPromises();
    expect(router.currentRoute.value.query.active).toBe('0');
    expect(urls.at(-1)).toBe('/api/admin/projects/overview?activeOnly=0');
    expect(w.text()).toContain('Old Co');
    // The switch is a labelled control inside the filter bar, with its state in words.
    expect(w.get('label.switch-row').text()).toContain('Active only');
    expect(w.get('label.switch-row').text()).toContain('Off: showing all projects');
    expect(w.get('.filter-menu').find('input[role="switch"]').exists()).toBe(true);
    await w.get('input[role="switch"]').setValue(true);
    await flushPromises();
    expect(router.currentRoute.value.query.active).toBeUndefined();
    expect(urls.at(-1)).toBe('/api/admin/projects/overview?activeOnly=1');
  });

  it('filters by who has the ball and by search, from the address', async () => {
    const { w } = await mountView('/admin/projects?status=you');
    expect(w.findAll('tbody th a').map((a) => a.text())).toEqual(['Bay Food Bank']);
    const { w: w2 } = await mountView('/admin/projects?q=camp');
    expect(w2.findAll('tbody th a').map((a) => a.text())).toEqual(['Camp Sunrise']);
    const { w: w3 } = await mountView('/admin/projects?q=zzz');
    expect(w3.text()).toContain('No project matches these filters.');
  });

  it('can be used by keyboard: every control is a labelled native control and each client is a link', async () => {
    const { w } = await mountView();
    for (const el of w.findAll('input, select, button')) {
      const id = el.attributes('id');
      const labelled = !!el.attributes('aria-label') || !!el.element.closest('label') || (id && w.find(`label[for="${id}"]`).exists()) || el.text().length > 0;
      expect(labelled, el.html()).toBe(true);
    }
    expect(w.findAll('tbody th a').every((a) => a.attributes('href'))).toBe(true);
  });

  it('has no automated accessibility violations', async () => {
    const { w } = await mountView();
    const r = await axe.run(w.element, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
  });

  it('says so when there is nothing active', async () => {
    (globalThis.fetch as any).mockImplementation(() => json(200, { projects: [] }));
    const { w } = await mountView();
    expect(w.text()).toContain('No active client projects right now');
  });
});
