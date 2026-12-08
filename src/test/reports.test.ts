import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import ReportsView from '../views/admin/ReportsView.vue';
import { useSession } from '../stores/session';

const owner = () => { useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' }; };
const revenue = { months: [
  { month: `${new Date().getFullYear() - 1}-11`, wonCount: 2, wonValue: 8000, lostCount: 1, lostValue: 1500 },
  { month: `${new Date().getFullYear() - 3}-05`, wonCount: 9, wonValue: 99999, lostCount: 0, lostValue: 0 },
], openValue: 4000, openWithoutValue: 0, wonWithoutValue: 1 };

let urls: string[] = [];
let status = 200;
let errorBody: unknown = { error: 'too_many_rows' };

beforeEach(() => {
  setActivePinia(createPinia());
  urls = [];
  status = 200;
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    urls.push(String(url));
    if (String(url).startsWith('/api/admin/crm/revenue')) return Promise.resolve(new Response(JSON.stringify(revenue), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    if (status === 200) return Promise.resolve(new Response('a,b\r\n', { status: 200, headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="trts-pipeline-2026-12-08.csv"' } }));
    return Promise.resolve(new Response(JSON.stringify(errorBody), { status: 400, headers: { 'Content-Type': 'application/json' } }));
  });
});
afterEach(() => vi.restoreAllMocks());

describe('Reports page', () => {
  it('is for tax: five reports, a period that fills the dates, revenue by month, and passes axe', async () => {
    owner();
    const w = mount(ReportsView, { attachTo: document.body });
    await flushPromises();
    const last = new Date().getFullYear() - 1;
    expect(w.findAll('form.report-card').map((f) => f.get('h3').text())).toEqual(['Invoices', 'Revenue by month', 'Closed deals', 'Clients', 'Projects']);
    // Pipeline lists moved to the Funnel page.
    expect(w.text()).not.toContain('Quiet leads');
    expect((w.get('#period-from').element as HTMLInputElement).value).toBe(`${last}-01-01`);
    // The revenue table follows the period: the old month is left out, the totals are for this period only.
    expect(w.text()).toContain('$8,000');
    expect(w.text()).not.toContain('$99,999');
    expect(w.text()).toContain('1 Won deal has no value');
    await w.findAll('form.report-card')[0]!.trigger('submit');
    await flushPromises();
    expect(urls).toContain(`/api/admin/reports/invoices.csv?from=${last}-01-01&to=${last}-12-31`);
    expect(w.text()).toContain('Invoices downloaded.');
    await w.find('#period-from').setValue(`${last}-03-01`);
    await w.findAll('form.report-card')[2]!.trigger('submit');
    await flushPromises();
    expect(urls).toContain(`/api/admin/reports/closed_deals.csv?from=${last}-03-01&to=${last}-12-31`);
    // Clients has no dates.
    await w.findAll('form.report-card')[3]!.trigger('submit');
    await flushPromises();
    expect(urls).toContain('/api/admin/reports/clients.csv');
    const r = await axe.run(w.element as HTMLElement, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
    w.unmount();
  });

  it('says in plain words when a report is too big or the dates are wrong', async () => {
    owner();
    const w = mount(ReportsView);
    status = 400;
    await w.findAll('form.report-card')[0]!.trigger('submit');
    await flushPromises();
    expect(w.text()).toContain('more than 10,000 rows');
    errorBody = { error: 'invalid_input' };
    await w.findAll('form.report-card')[0]!.trigger('submit');
    await flushPromises();
    expect(w.text()).toContain('first date must not be after the last');
  });

  it('the assistant sees a notice and no downloads; wording has no em dash or rejected', () => {
    useSession().me = { role: 'admin', email: 'a@trts.example', needsSecondStep: false, staffRole: 'assistant' };
    const w = mount(ReportsView);
    expect(w.text()).toContain('Only the owner can download reports');
    expect(w.find('button').exists()).toBe(false);
    const src = ReportsView.toString();
    expect(src).not.toContain('—');
    expect(src.toLowerCase()).not.toContain('rejected');
  });
});
