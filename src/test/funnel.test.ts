import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FunnelView from '../views/admin/FunnelView.vue';
import { useSession } from '../stores/session';

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const cell = (source: string, origin: string, stage: string, count: number, value = 0) => ({ source, origin, stage, count, value });
const data = {
  sources: [],
  origins: [],
  links: [{ id: 'l1', slug: 'linkedin-post-accessibility', label: 'LinkedIn post: accessibility', createdAt: '2026-11-24T12:00:00Z', leads: 3, visits: 12, lastVisitAt: '2026-12-10T15:00:00Z' }],
  cells: [
    cell('Website form', 'inbound', 'to_contact', 2),
    cell('Website form', 'inbound', 'proposal_sent', 1, 3000),
    cell('Website form', 'inbound', 'won', 1, 5000),
    cell('Referral', 'outbound', 'to_contact', 1),
    cell('Referral', 'outbound', 'nurture', 1),
  ],
  monthly: [{ month: 11, source: 'Website form', stage: 'to_contact', count: 2 }],
};
const urls: string[] = [];
const stubs = { RouterLink: { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' } };

beforeEach(() => {
  setActivePinia(createPinia());
  urls.length = 0;
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    urls.push(String(url));
    const u = String(url);
    if (u.startsWith('/api/admin/crm/funnel')) return json(200, data);
    if (u === '/api/admin/crm/quiet-leads') return json(200, { leads: [{ dealId: 'd1', organizationId: 'o1', organizationName: 'Quiet Co', stage: 'contacted', contactName: 'Pat', lastActivityAt: '2026-10-01T00:00:00Z', daysQuiet: 40 }] });
    if (u === '/api/admin/overdue') return json(200, { items: [{ kind: 'step', targetId: 's1', organizationId: 'o2', organizationName: 'Late Co', title: 'Send logo', dueOn: '2026-11-20', businessDaysOverdue: 5 }] });
    if (u.startsWith('/api/admin/reports/')) return Promise.resolve(new Response('a,b\r\n', { status: 200, headers: { 'Content-Type': 'text/csv' } }));
    return json(404, { error: 'not_found' });
  });
});
afterEach(() => vi.restoreAllMocks());
const as = (role: 'owner' | 'assistant') => {
  useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: role };
};

const year = new Date().getFullYear();
const btn = (w: ReturnType<typeof mount>, text: string) => w.findAll('button').find((b) => b.text().trim() === text)!;

describe('Funnel', () => {
  it('starts on the current year and all months, and shows stages, revenue, sources and tracked links', async () => {
    as('owner');
    const w = mount(FunnelView, { global: { stubs } });
    await flushPromises();
    expect(urls[0]).toBe(`/api/admin/crm/funnel?year=${year}`);
    expect(btn(w, String(year)).attributes('aria-pressed')).toBe('true');
    expect(btn(w, 'All months').attributes('aria-pressed')).toBe('true');
    expect(w.text()).toContain('Proposal');
    expect(w.text()).toContain('$5,000');
    expect(w.text()).toContain('Website form');
    expect(w.text()).toContain('Referral');
    // Tracked links are a compact table: link, visits, last visit, leads.
    const row = w.findAll('table').find((t) => t.text().includes('LinkedIn post: accessibility'))!;
    expect(row.findAll('thead th').map((h) => h.text().replace(/Copy$/, '').replace(/[↕↑↓]/g, '').trim()).filter(Boolean)).toEqual(['Link', 'Visits', 'Last visit', 'Leads']);
    expect(row.findAll('tbody td').map((d) => d.text()).slice(0, 3)).toEqual(['12', expect.stringContaining('Dec 10'), '3']);
    expect(w.text()).toContain('?src=linkedin-post-accessibility');
    expect(w.find('#link-label').exists()).toBe(true);
    expect(w.text()).not.toContain('Newsletter');
  });

  it('asks again with the picked year and month', async () => {
    as('owner');
    const w = mount(FunnelView, { global: { stubs } });
    await flushPromises();
    await btn(w, 'Nov').trigger('click');
    await flushPromises();
    expect(urls.filter((u) => u.includes("funnel")).at(-1)).toBe(`/api/admin/crm/funnel?year=${year}&month=11`);
    await btn(w, 'All years').trigger('click');
    await flushPromises();
    expect(urls.filter((u) => u.includes("funnel")).at(-1)).toBe("/api/admin/crm/funnel?month=11");
  });

  it('a stage box and a source click change the numbers on the page', async () => {
    as('owner');
    const w = mount(FunnelView, { global: { stubs } });
    await flushPromises();
    expect(w.find('.funnel-tiles').text()).toContain('6');
    const slice = (name: string) => w.findAll('.funnel-row').find((b) => b.text().startsWith(name))!;
    await slice('New').trigger('click');
    expect(slice('New').attributes('aria-pressed')).toBe('false');
    expect(w.find('.funnel-tiles').text()).toContain('3contacts');
    await slice('New').trigger('click');
    // Later sits under the funnel and filters the same way.
    await slice('Later').trigger('click');
    expect(w.find('.funnel-tiles').text()).toContain('5contacts');
    await slice('Later').trigger('click');
    await w.findAll('.source-row').find((b) => b.text().includes('Referral'))!.trigger('click');
    expect(w.text()).toContain('Showing only Referral');
    expect(w.find('.funnel-tiles').text()).toContain('2');
    await w.findAll('button').find((b) => b.text() === 'Show all sources')!.trigger('click');
    expect(w.find('.funnel-tiles').text()).toContain('6');
  });

  it('links to Contacts with the same filters preselected', async () => {
    as('owner');
    const w = mount(FunnelView, { global: { stubs } });
    await flushPromises();
    const to = (el: { attributes: (k: string) => string | undefined }) => JSON.parse(el.attributes('data-to')!);
    // whole page: this year, all months, every stage shown
    expect(to(w.find('.open-contacts a'))).toEqual({ name: 'admin-contacts', query: { from: 'funnel', year: String(year) } });
    // one stage
    const won = w.findAll('.funnel-line').find((l) => l.text().includes('Won'))!;
    expect(to(won.find('a')).query).toMatchObject({ stage: 'won', year: String(year) });
    // one source
    const ref = w.findAll('.legend-line').find((l) => l.text().includes('Referral'))!;
    expect(to(ref.find('a')).query).toMatchObject({ source: 'Referral' });
    // a hidden stage drops out of the whole-page link
    await w.findAll('.funnel-row').find((b) => b.text().startsWith('Later'))!.trigger('click');
    expect(to(w.find('.open-contacts a')).query.stage).not.toContain('nurture');
  });

  it('the assistant reads it and cannot create links', async () => {
    as('assistant');
    const w = mount(FunnelView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('Website form');
    expect(w.find('#link-label').exists()).toBe(false);
  });

  it('shows quiet leads and what is late, and the owner can export from here with the picked year', async () => {
    as('owner');
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const w = mount(FunnelView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('Quiet Co');
    expect(w.text()).toContain('40 days quiet');
    expect(w.text()).toContain('Late Co');
    expect(w.text()).toContain('5 business days late');
    // Money reports are not here any more.
    expect(w.text()).not.toContain('Won and lost by month');
    await w.findAll('button').find((b) => b.text().startsWith('Open deals'))!.trigger('click');
    await flushPromises();
    expect(urls).toContain(`/api/admin/reports/pipeline.csv?from=${year}-01-01&to=${year}-12-31`);
    expect(w.text()).toContain('Open deals downloaded.');
  });

  it('the assistant sees the lists but no export', async () => {
    as('assistant');
    const w = mount(FunnelView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('Quiet Co');
    expect(w.text()).not.toContain('Export from the funnel');
  });
});
