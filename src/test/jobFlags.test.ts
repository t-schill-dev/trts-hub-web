import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import TodayView from '../views/admin/TodayView.vue';
import EmailView from '../views/admin/EmailView.vue';
import { routeLocationKey } from 'vue-router';
import { useSession } from '../stores/session';

// A2: scheduled jobs that failed or stopped are flagged on Today (staff only), with Got it for a failed one.
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const flag = (over: Record<string, unknown> = {}) => ({ job: 'automations', kind: 'failed', reason: 'invalid_input', failuresInRow: 1, lastFailedAt: '2026-12-07T15:00:00Z', lastOkAt: '2026-12-07T14:55:00Z', running: false, ...over });
const stubs = { RouterLink: { template: '<a><slot /></a>' } };
let flags: () => Promise<Response>;
let acked: string[];

beforeEach(() => {
  setActivePinia(createPinia());
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'assistant' };
  acked = [];
  flags = () => json({ emailOn: true, flags: [flag(), flag({ job: 'keep_awake', kind: 'silent', reason: null, failuresInRow: 0, lastFailedAt: null, lastOkAt: '2026-12-05T09:01:00Z' })] });
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const p = String(url);
    if (p === '/api/admin/job-flags') return flags();
    if (p.startsWith('/api/admin/job-flags/') && p.endsWith('/ack') && init?.method === 'POST') {
      acked.push(p.split('/')[4]!);
      return json({ emailOn: true, flags: [flag({ job: 'keep_awake', kind: 'silent', reason: null, failuresInRow: 0, lastFailedAt: null, lastOkAt: '2026-12-05T09:01:00Z' })] });
    }
    if (p === '/api/admin/today') return json({ tasks: [], followUps: [], calls: [], clientSteps: [] });
    if (p === '/api/admin/today/picks') return json({ limit: 5, addedToday: 0, items: [] });
    if (p.startsWith('/api/admin/organizations')) return json({ contacts: [] });
    return json({ events: [], items: [], overdue: [] });
  });
});
afterEach(() => vi.restoreAllMocks());

describe('scheduled job flags on Today', () => {
  it('lists each flagged job in a compact table with plain words, an amber mark (no red), and Got it only for a failed job', async () => {
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    const card = w.get('.job-flags');
    expect(card.get('h2').text()).toBe('Scheduled jobs that need a look');
    expect(card.find('table.data-table').exists()).toBe(true);
    const rows = card.findAll('tbody tr');
    expect(rows).toHaveLength(2);
    expect(rows[0]!.text()).toContain('Automations');
    expect(rows[0]!.text()).toContain('Failed');
    expect(rows[0]!.text()).toContain('invalid_input');
    expect(rows[1]!.text()).toContain('Keep-awake');
    expect(rows[1]!.text()).toContain('Not running');
    expect(rows[0]!.find('button').exists()).toBe(true);
    expect(rows[1]!.find('button').exists()).toBe(false);
    expect(card.find('.tag-overdue').exists()).toBe(false);
    expect(card.text()).not.toMatch(/overdue|missing/i);
    const r = await axe.run(card.element as HTMLElement, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
    w.unmount();
  });

  it('says a job that failed and is working again, and how many times in a row it failed', async () => {
    flags = () => json({ emailOn: true, flags: [flag({ running: true, failuresInRow: 0 }), flag({ job: 'reminders', failuresInRow: 3 })] });
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    const text = w.get('.job-flags').text();
    expect(text).toContain('Failed, running again');
    expect(text).toContain('Failed 3 times in a row');
    w.unmount();
  });

  it('Got it sends the job name and drops the row', async () => {
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    await w.get('.job-flags tbody tr button').trigger('click');
    await flushPromises();
    expect(acked).toEqual(['automations']);
    expect(w.findAll('.job-flags tbody tr')).toHaveLength(1);
    w.unmount();
  });

  it('shows nothing when no job is flagged, and Today still loads when the flags cannot be read', async () => {
    flags = () => json({ emailOn: true, flags: [] });
    let w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    expect(w.find('.job-flags').exists()).toBe(false);
    w.unmount();
    flags = () => json({ error: 'unknown' }, 500);
    w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    expect(w.find('.job-flags').exists()).toBe(false);
    expect(w.text()).toContain('Do next');
    w.unmount();
  });
});

describe('the mail sync flag belongs on the Email tab', () => {
  const mailFlag = flag({ job: 'mail_sync', kind: 'silent', reason: null, failuresInRow: 0, lastFailedAt: null, lastOkAt: '2026-12-22T17:35:00Z' });
  beforeEach(() => {
    flags = () => json({ emailOn: true, flags: [flag(), mailFlag] });
  });

  it('Today lists the other jobs but not the mail sync', async () => {
    const w = mount(TodayView, { global: { stubs }, attachTo: document.body });
    await flushPromises();
    const text = w.get('.job-flags').text();
    expect(text).toContain('Automations');
    expect(text).not.toContain('Mail sync');
    w.unmount();
  });

  it('the Email tab shows the mail sync flag and only that one', async () => {
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
    const w = mount(EmailView, { global: { stubs, provide: { [routeLocationKey as symbol]: { name: 'admin-email', query: {} } } }, attachTo: document.body });
    await flushPromises();
    const text = w.get('.job-flags').text();
    expect(text).toContain('Mail sync');
    expect(text).toContain('Not running');
    expect(text).not.toContain('Automations');
    w.unmount();
  });
});
