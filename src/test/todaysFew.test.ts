import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import TodayView from '../views/admin/TodayView.vue';
import { useSession } from '../stores/session';

const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }));
const item = (n: number, fit: string | null = 'Fit: Strong') => ({ organizationId: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, name: `ZZ Test ${n}`, contactName: 'ZZ Test Person', source: 'Referral', fit, tags: [], importedAt: null });
let items: any[] = [];
let answer: any;
const posts: any[] = [];
const stubs = { RouterLink: { template: '<a><slot /></a>' } };
const as = (role: 'owner' | 'assistant') => { useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: role }; };

beforeEach(() => {
  setActivePinia(createPinia());
  posts.length = 0;
  items = [item(1), item(2, null)];
  answer = { added: 1, stage: 'to_contact', skipped: [], needsConfirm: null };
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const p = String(url);
    if (p === '/api/admin/crm/todays-few' ) return json({ limit: 5, addedToday: 0, items });
    if (p === '/api/admin/crm/todays-few/add') { posts.push(JSON.parse(String(init!.body))); const a = posts.at(-1).force ? { ...answer, needsConfirm: null } : answer; items = items.slice(1); return json(a); }
    if (p === '/api/admin/crm/today') return json({ tasks: [], followUps: [], calls: [], clientSteps: [] });
    if (p.startsWith('/api/admin/crm/contacts')) return json({ contacts: [] });
    return json({ events: [], items: [], overdue: [] });
  });
});
afterEach(() => vi.restoreAllMocks());

describe("Today's few", () => {
  it('lists the suggestions, adds nobody until the owner clicks, then adds one to New', async () => {
    as('owner');
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    expect(w.text()).toContain("Today's few");
    expect(w.text()).toContain('Fit: Strong');
    expect(posts).toHaveLength(0);
    await w.findAll('button').find((b) => b.text().startsWith('Add to New'))!.trigger('click');
    await flushPromises();
    expect(posts[0]).toMatchObject({ organizationId: item(1).organizationId, force: false });
    expect(w.text()).toContain('ZZ Test 1 is on the pipeline in New.');
    const r = await axe.run(w.element as HTMLElement, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
    w.unmount();
  });
  it('asks once when New is full, and Add anyway sends force', async () => {
    as('owner');
    answer = { added: 0, stage: 'to_contact', skipped: [], needsConfirm: { current: 25, adding: 1, limit: 25 } };
    const w = mount(TodayView, { global: { stubs } });
    await flushPromises();
    await w.findAll('button').find((b) => b.text().startsWith('Add to New'))!.trigger('click');
    await flushPromises();
    expect(w.text()).toContain('New already holds 25 and the limit is 25');
    items = [item(1)];
    await w.findAll('button').find((b) => b.text() === 'Add anyway')!.trigger('click');
    await flushPromises();
    expect(posts[1]).toMatchObject({ force: true });
  });
  it('the assistant sees the list and no Add buttons; wording has no em dash or rejected', async () => {
    as('assistant');
    const w = mount(TodayView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('ZZ Test 1');
    expect(w.findAll('button').some((b) => b.text().startsWith('Add to New'))).toBe(false);
    const src = TodayView.toString();
    expect(src).not.toContain('—');
    expect(src.toLowerCase()).not.toContain('rejected');
  });
});
