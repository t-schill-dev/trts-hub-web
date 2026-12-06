import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import ImportProgress from '../components/ImportProgress.vue';
import { countUp, reducedMotion } from '../lib/motion';
import CrmPipelineView from '../views/admin/CrmPipelineView.vue';
import TodayView from '../views/admin/TodayView.vue';
import { useSession } from '../stores/session';

function setReduced(on: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: on && q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
}
const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }));

let css = '';
beforeEach(async () => {
  setActivePinia(createPinia());
  // The style sheet is read from disk: the test runner does not hand back raw CSS.
  const fs = await import('node:fs' as string);
  css = fs.readFileSync(`${(globalThis as unknown as { process: { cwd(): string } }).process.cwd()}/src/motion.css`, 'utf8');
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });

describe('motion foundation', () => {
  it('has one reduced-motion switch that zeroes every duration and drops the animations', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*--motion-fast: 0ms[\s\S]*--motion-base: 0ms[\s\S]*--motion-slow: 0ms/);
    expect(css).toMatch(/\.m-settle-in[\s\S]*animation: none !important/);
  });
  it('moves only transform and opacity (no layout properties are animated)', () => {
    const transitions = [...css.matchAll(/transition:([^;]+);/g)].map((m) => m[1]!);
    for (const t of transitions) expect(t).not.toMatch(/\b(width|height|top|left|margin|padding)\b/);
  });
  it('countUp jumps straight to the end with reduced motion, and cancelling also jumps to the end', () => {
    setReduced(true);
    expect(reducedMotion()).toBe(true);
    const seen: number[] = [];
    countUp(0, 212, (n) => seen.push(n));
    expect(seen).toEqual([212]);
    setReduced(false);
    const seen2: number[] = [];
    const cancel = countUp(0, 50, (n) => seen2.push(n), 600);
    cancel();
    expect(seen2.at(-1)).toBe(50);
  });
  it('the progress bar says what is happening in words, fills, and ends full; reduced motion shows a still bar', async () => {
    setReduced(false);
    const w = mount(ImportProgress, { props: { running: true, rows: 212 }, attachTo: document.body });
    expect(w.text()).toContain('Adding 212 rows');
    const r = await axe.run(w.element as HTMLElement, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations).toEqual([]);
    w.unmount();
    vi.useFakeTimers();
    const w2 = mount(ImportProgress, { props: { running: true, rows: 212 } });
    const first = (w2.find('.ui-progress-fill').attributes('style') ?? '');
    vi.advanceTimersByTime(800);
    await w2.vm.$nextTick();
    expect(w2.find('.ui-progress-fill').attributes('style')).not.toBe(first);
    await w2.setProps({ running: false });
    expect(w2.find('.ui-progress-fill').attributes('style')).toContain('scaleX(1)');
    expect(w2.text()).toContain('All rows are in');
    w2.unmount();
    setReduced(true);
    const still = mount(ImportProgress, { props: { running: true, rows: 10 } });
    vi.advanceTimersByTime(2000);
    await still.vm.$nextTick();
    expect(still.find('.ui-progress-fill').attributes('style')).toContain('scaleX(0.5)');
  });
});

describe('staff screens use it; the client side does not', () => {
  it('Pipeline cards lift and settle, and a held card does not block the Move to menu', async () => {
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      const p = String(url);
      if (p === '/api/admin/crm/board') return json({ cards: [{ dealId: 'd1', organizationId: 'o1', organizationName: 'ZZ Test', stage: 'to_contact', contactName: null, contactEmail: null, proposalSentAt: null, valueEstimate: null, lostReason: null, source: null, followUpOn: null, nextStep: null, lifecycle: 'lead', portalStage: null }] });
      if (p === '/api/admin/crm/today') return json({ tasks: [], followUps: [], calls: [], clientSteps: [] });
      return json({ leads: [] });
    });
    const w = mount(CrmPipelineView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    const card = w.find('article.deal');
    expect(card.classes()).toEqual(expect.arrayContaining(['m-card', 'm-settle-in']));
    expect(card.find('select').exists()).toBe(true);
  });
  it('Pipeline: a card moved on and a card moved back animate the same way, from opposite sides', async () => {
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
    let stage = 'contacted';
    const card = () => ({ dealId: 'd1', organizationId: 'o1', organizationName: 'ZZ Test', stage, contactName: null, contactEmail: null, proposalSentAt: null, valueEstimate: null, lostReason: null, source: null, followUpOn: null, nextStep: null, lifecycle: 'lead', portalStage: null });
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
      const p = String(url);
      if (p === '/api/admin/crm/board') return json({ cards: [card()] });
      if (p === '/api/admin/crm/today') return json({ tasks: [], followUps: [], calls: [], clientSteps: [] });
      if (p.endsWith('/stage') || (init?.method === 'POST' && p.includes('/crm/'))) { stage = JSON.parse(String(init?.body)).stage; return json({ ok: true }); }
      return json({ leads: [] });
    });
    const w = mount(CrmPipelineView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    const select = () => w.find('article.deal select');
    await select().setValue('proposal_sent');
    await flushPromises();
    expect(w.find('article.deal').classes()).toEqual(expect.arrayContaining(['m-settle-in', 'm-from-left']));
    await select().setValue('to_contact');
    await flushPromises();
    expect(w.find('article.deal').classes()).toEqual(expect.arrayContaining(['m-settle-in', 'm-from-right']));
    expect(css).toMatch(/\.m-from-left\s*\{\s*animation-name: m-from-left/);
    expect(css).toMatch(/\.m-from-right\s*\{\s*animation-name: m-from-right/);
  });
  it('Today shows a calm all-clear and uses the slide-away list', async () => {
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      const p = String(url);
      if (p === '/api/admin/crm/today') return json({ tasks: [], followUps: [], calls: [], clientSteps: [] });
      if (p.startsWith('/api/admin/crm/contacts')) return json({ contacts: [] });
      return json({ events: [], items: [], overdue: [] });
    });
    const w = mount(TodayView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    expect(w.text()).toContain('All clear.');
    expect(w.find('.all-clear').classes()).toContain('m-fade-in');
  });
  it('no client view or client component uses a motion class', () => {
    const files = import.meta.glob('../views/client/**/*.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    expect(Object.keys(files).length).toBeGreaterThan(0);
    for (const [name, src] of Object.entries(files)) expect(src, name).not.toMatch(/\bm-(card|settle-in|fade-in|column|fill|bar)\b/);
  });
});
