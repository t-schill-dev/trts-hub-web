import axe from 'axe-core';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ThisWeek from '../components/ThisWeek.vue';
import WeeklyUpdatePanel from '../components/WeeklyUpdatePanel.vue';

// Phase 6c screens: the client's "This week" on Home and the owner's composer on the client page.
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
const note = (o: Record<string, unknown> = {}) => ({
  id: 'w1', summary: 'Module 1 is in review.', progress: 'Slides are drafted.', nextMilestone: 'Review call on Friday.',
  decisionsNeeded: 'Pick a course title.', publishedAt: '2026-12-08T15:00:00Z', ...o,
});
async function noAxeViolations(el: Element) {
  const r = await axe.run(el, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
}
beforeEach(() => setActivePinia(createPinia()));
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('client This week', () => {
  it('shows the newest note in full and the earlier ones in a list', async () => {
    mockApi({ 'GET /api/me/weekly-updates': () => json(200, { updates: [note(), note({ id: 'w0', summary: 'Kickoff done.', progress: '', nextMilestone: '', decisionsNeeded: '', publishedAt: '2026-12-01T15:00:00Z' })] }) });
    const w = mount(ThisWeek, { attachTo: document.body });
    await flushPromises();
    const text = w.text();
    for (const word of ['This week', 'Module 1 is in review.', 'Progress', 'Slides are drafted.', 'Next milestone', 'Decisions needed from you', 'Earlier notes (1)', 'Kickoff done.']) expect(text).toContain(word);
    expect(w.findAll('.tw-list li')).toHaveLength(1);
    await noAxeViolations(w.element);
  });

  it('shows nothing when there is no note, and nothing when the list cannot load', async () => {
    mockApi({ 'GET /api/me/weekly-updates': () => json(200, { updates: [] }) });
    const empty = mount(ThisWeek);
    await flushPromises();
    expect(empty.find('section').exists()).toBe(false);
    vi.restoreAllMocks();
    mockApi({ 'GET /api/me/weekly-updates': () => json(500, { error: 'internal_error' }) });
    const failed = mount(ThisWeek);
    await flushPromises();
    expect(failed.find('section').exists()).toBe(false);
  });
});

describe('staff This week panel', () => {
  it('the owner publishes a note; only the summary is required', async () => {
    mockApi({
      'GET /api/admin/projects/p1/weekly-updates': () => json(200, { updates: [] }),
      'POST /api/admin/projects/p1/weekly-updates': (b) => json(201, { updates: [note({ summary: b.summary })] }),
    });
    const w = mount(WeeklyUpdatePanel, { props: { projectId: 'p1', canWrite: true }, attachTo: document.body });
    await flushPromises();
    await w.find('form button[type=submit]').trigger('submit');
    await w.find('form').trigger('submit');
    expect(w.text()).toContain('Write the summary first.');
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
    await w.findAll('textarea')[0]!.setValue('On track.');
    await w.find('form').trigger('submit');
    await flushPromises();
    expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({ summary: 'On track.' });
    expect(w.text()).toContain('On track.');
    expect((w.findAll('textarea')[0]!.element as HTMLTextAreaElement).value).toBe('');
    await noAxeViolations(w.element);
  });

  it('the assistant sees earlier notes but no form', async () => {
    mockApi({ 'GET /api/admin/projects/p1/weekly-updates': () => json(200, { updates: [note()] }) });
    const w = mount(WeeklyUpdatePanel, { props: { projectId: 'p1', canWrite: false } });
    await flushPromises();
    expect(w.find('form').exists()).toBe(false);
    expect(w.text()).toContain('Module 1 is in review.');
    expect(w.text()).toContain('Only the owner can publish');
  });
});
