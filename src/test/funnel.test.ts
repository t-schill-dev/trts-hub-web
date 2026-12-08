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
  links: [{ id: 'l1', slug: 'linkedin-post-accessibility', label: 'LinkedIn post: accessibility', createdAt: '2026-11-24T12:00:00Z', leads: 3 }],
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
    return String(url).startsWith('/api/admin/crm/funnel') ? json(200, data) : json(404, { error: 'not_found' });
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
    expect(w.text()).toContain('3 leads');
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
    await btn(w, 'Lead').trigger('click');
    expect(btn(w, 'Lead').attributes('aria-pressed')).toBe('false');
    expect(w.find('.funnel-tiles').text()).toContain('3contacts');
    await btn(w, 'Lead').trigger('click');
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
    await btn(w, 'Later').trigger('click');
    expect(to(w.find('.open-contacts a')).query.stage).not.toContain('nurture');
  });

  it('the assistant reads it and cannot create links', async () => {
    as('assistant');
    const w = mount(FunnelView, { global: { stubs } });
    await flushPromises();
    expect(w.text()).toContain('Website form');
    expect(w.find('#link-label').exists()).toBe(false);
  });
});
