import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import ReportsView from '../views/admin/ReportsView.vue';
import { useSession } from '../stores/session';

const owner = () => { useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' }; };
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
    if (status === 200) return Promise.resolve(new Response('a,b\r\n', { status: 200, headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="trts-pipeline-2026-12-08.csv"' } }));
    return Promise.resolve(new Response(JSON.stringify(errorBody), { status: 400, headers: { 'Content-Type': 'application/json' } }));
  });
});
afterEach(() => vi.restoreAllMocks());

describe('Reports page', () => {
  it('shows ten reports, downloads with the chosen dates, and passes axe', async () => {
    owner();
    const w = mount(ReportsView, { attachTo: document.body });
    expect(w.findAll('form.report-card')).toHaveLength(10);
    await w.find('#rf-pipeline').setValue('2026-11-01');
    await w.find('#rt-pipeline').setValue('2026-11-30');
    await w.findAll('form.report-card')[1]!.trigger('submit');
    await flushPromises();
    expect(urls).toEqual(['/api/admin/reports/pipeline.csv?from=2026-11-01&to=2026-11-30']);
    expect(w.text()).toContain('Pipeline downloaded.');
    await w.find('#rd-quiet_leads').setValue(30);
    await w.findAll('form.report-card').find((f) => f.text().includes('Quiet leads'))!.trigger('submit');
    await flushPromises();
    expect(urls[1]).toBe('/api/admin/reports/quiet_leads.csv?days=30');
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
