import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const routeQuery = vi.hoisted(() => ({ value: undefined as undefined | { query: Record<string, string> } }));
vi.mock('vue-router', async (orig) => ({ ...(await orig<typeof import('vue-router')>()), useRoute: () => routeQuery.value }));
import CrmContactsView from '../views/admin/CrmContactsView.vue';
import { useSession } from '../stores/session';

const row = (id: string, name: string, emails: string[]) => ({
  organizationId: id, name, lifecycle: 'lead', tags: [], source: null, origin: null, contactName: null, stage: null,
  followUpOn: null, createdAt: null, lastActivityAt: null, portalStage: null, active: true, emails, people: [], possibleDuplicateOf: null,
});

describe('contacts email filter', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve(new Response(
      JSON.stringify({ contacts: [row('1', 'Has Mail Co', ['a@x.org']), row('2', 'Form Only Co', [])] }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
  });
  afterEach(() => vi.restoreAllMocks());
  it('filters by email present or missing and clears the filters', async () => {
    const w = mount(CrmContactsView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    expect(w.text()).toContain('2 contacts');
    await w.find('#email-filter').setValue('none');
    expect(w.text()).toContain('1 contacts');
    expect(w.text()).toContain('Form Only Co');
    expect(w.text()).not.toContain('Has Mail Co');
    await w.find('#email-filter').setValue('has');
    expect(w.text()).toContain('Has Mail Co');
    expect(w.text()).not.toContain('Form Only Co');
    await w.findAll('button').find((b) => b.text() === 'Clear filters')!.trigger('click');
    expect(w.text()).toContain('2 contacts');
    expect(w.findAll('button').some((b) => b.text() === 'Clear filters')).toBe(false);
  });
});

describe('contacts sort', () => {
  const r2 = (id: string, name: string, follow: string | null, act: string | null) => ({ ...row(id, name, []), followUpOn: follow, lastActivityAt: act });
  beforeEach(() => {
    setActivePinia(createPinia());
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve(new Response(JSON.stringify({ contacts: [
      r2('1', 'Pine Clinic', null, '2026-11-01T10:00:00Z'),
      r2('2', 'Harbor Schools', '2026-12-20', '2026-12-01T10:00:00Z'),
      r2('3', 'Oak Library', '2026-12-10', null),
    ] }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
  });
  afterEach(() => vi.restoreAllMocks());
  const order = (w: ReturnType<typeof mount>) => w.findAll('td[data-label="Organization"] .name-link').map((e) => e.text());
  it('sorts from the column headers: click to sort, again to reverse, again to reset; empty dates last; no Sort by buttons above the table', async () => {
    const w = mount(CrmContactsView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    const btn = (label: string) => w.findAll('th .th-sort').find((b) => b.text().includes(label))!;
    expect(w.find('.sort-toggle').exists()).toBe(false);
    expect(w.find('#sort-by').exists()).toBe(false);
    expect(order(w)).toEqual(['Pine Clinic', 'Harbor Schools', 'Oak Library']);
    await btn('Organization').trigger('click');
    expect(order(w)).toEqual(['Harbor Schools', 'Oak Library', 'Pine Clinic']);
    expect(btn('Organization').element.closest('th')!.getAttribute('aria-sort')).toBe('ascending');
    await btn('Organization').trigger('click');
    expect(order(w)).toEqual(['Pine Clinic', 'Oak Library', 'Harbor Schools']);
    await btn('Organization').trigger('click');
    expect(order(w)).toEqual(['Pine Clinic', 'Harbor Schools', 'Oak Library']);
    expect(btn('Organization').element.closest('th')!.getAttribute('aria-sort')).toBe('none');
    await btn('Next follow-up').trigger('click');
    expect(order(w)).toEqual(['Oak Library', 'Harbor Schools', 'Pine Clinic']);
    await btn('Next follow-up').trigger('click');
    expect(order(w)).toEqual(['Harbor Schools', 'Oak Library', 'Pine Clinic']);
    await btn('Last activity').trigger('click');
    expect(order(w)).toEqual(['Harbor Schools', 'Pine Clinic', 'Oak Library']);
    await btn('Last activity').trigger('click');
    expect(order(w)).toEqual(['Pine Clinic', 'Harbor Schools', 'Oak Library']);
  });
});

describe('selection bar', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve(new Response(JSON.stringify({ contacts: [
      row('1', 'Has Mail Co', ['a@x.org']), row('2', 'Form Only Co', []),
    ] }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
  });
  afterEach(() => vi.restoreAllMocks());
  it('shows the add-to-pipeline bar only while someone is ticked, and hides it when unticked', async () => {
    const w = mount(CrmContactsView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    expect(w.find('.select-bar').exists()).toBe(false);
    const box = w.find('input[id="pick-1"]');
    await box.setValue(true);
    expect(w.find('.select-bar').exists()).toBe(true);
    expect(w.text()).toContain('1 selected');
    await box.setValue(false);
    expect(w.find('.select-bar').exists()).toBe(false);
  });
});

describe('why nothing can be selected', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve(new Response(JSON.stringify({ contacts: [
      { ...row('1', 'Client Co', ['a@x.org']), lifecycle: 'client' },
      { ...row('2', 'On Board Co', ['b@x.org']), stage: 'contacted' },
    ] }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
  });
  afterEach(() => vi.restoreAllMocks());
  it('lets the owner tick any row for bulk edit, and only enables Add to pipeline for leads', async () => {
    const w = mount(CrmContactsView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    expect((w.find('#pick-page').element as HTMLInputElement).disabled).toBe(false);
    await w.find('#pick-page').setValue(true);
    expect(w.text()).toContain('2 selected');
    expect(w.text()).toContain('Edit selected');
    const add = w.findAll('button').find((b) => b.text() === 'Add to pipeline')!;
    expect((add.element as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('sortable column headers', () => {
  const r3 = (id: string, name: string, contact: string | null, source: string | null) => ({ ...row(id, name, []), contactName: contact, source });
  beforeEach(() => {
    setActivePinia(createPinia());
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve(new Response(JSON.stringify({ contacts: [
      r3('1', 'Pine Clinic', 'Zed', 'Referral'), r3('2', 'Harbor Schools', 'Amy', null), r3('3', 'Oak Library', null, 'Event'),
    ] }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
  });
  afterEach(() => vi.restoreAllMocks());
  it('sorts from the column names, keeps aria-sort, and empty values go last', async () => {
    const w = mount(CrmContactsView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    const names = () => w.findAll('td[data-label="Organization"] .name-link').map((e) => e.text());
    const head = (label: string) => w.findAll('th .th-sort').find((b) => b.text().includes(label))!;
    await head('Organization').trigger('click');
    expect(names()).toEqual(['Harbor Schools', 'Oak Library', 'Pine Clinic']);
    expect(head('Organization').element.closest('th')!.getAttribute('aria-sort')).toBe('ascending');
    await head('Organization').trigger('click');
    expect(names()).toEqual(['Pine Clinic', 'Oak Library', 'Harbor Schools']);
    expect(head('Organization').element.closest('th')!.getAttribute('aria-sort')).toBe('descending');
    await head('Main contact').trigger('click');
    expect(names()).toEqual(['Harbor Schools', 'Pine Clinic', 'Oak Library']);
    await head('Source').trigger('click');
    expect(names()).toEqual(['Oak Library', 'Pine Clinic', 'Harbor Schools']);
    await head('Category').trigger('click');
    expect(head('Category').element.closest('th')!.getAttribute('aria-sort')).toBe('ascending');
    expect(w.findAll('th .th-sort')).toHaveLength(7);
    expect(w.find('.sort-btn').exists()).toBe(false);
  });
});

describe('contacts opened from the Funnel', () => {
  const mk = (id: string, name: string, source: string | null, stage: string | null, createdAt: string) =>
    ({ ...row(id, name, []), source, stage, createdAt });
  beforeEach(() => {
    setActivePinia(createPinia());
    useSession().me = { role: 'admin', email: 'x@trts.example', needsSecondStep: false, staffRole: 'owner' };
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve(new Response(JSON.stringify({ contacts: [
      mk('1', 'Unknown Co', null, 'to_contact', '2026-11-15T15:00:00Z'),
      mk('2', 'Cal Co', 'Cal.com booking', 'to_contact', '2026-11-15T15:00:00Z'),
      mk('3', 'Old Unknown Co', null, 'contacted', '2025-06-01T15:00:00Z'),
      mk('4', 'Won Unknown Co', null, 'won', '2026-11-20T15:00:00Z'),
    ] }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
  });
  afterEach(() => { vi.restoreAllMocks(); routeQuery.value = undefined; });
  it('opens on Past clients when the Clients page sends ?tab=past_client', async () => {
    routeQuery.value = { query: { tab: 'past_client' } };
    const w = mount(CrmContactsView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    const chip = w.findAll('.seg button').find((b) => b.text().startsWith('Past clients'))!;
    expect(chip.attributes('aria-pressed')).toBe('true');
  });
  it('starts with source, stages, year and month preselected, and they stay editable', async () => {
    routeQuery.value = { query: { from: 'funnel', source: '__none__', stage: 'to_contact,contacted', year: '2026', month: '11' } };
    const w = mount(CrmContactsView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    await flushPromises();
    expect(w.text()).toContain('Opened from the Funnel');
    expect((w.find('#source-filter').element as HTMLSelectElement).value).toBe('__none__');
    expect((w.find('#year-filter').element as HTMLSelectElement).value).toBe('2026');
    expect((w.find('#month-filter').element as HTMLSelectElement).value).toBe('11');
    expect(w.text()).toContain('Unknown Co');
    expect(w.text()).not.toContain('Cal Co');
    expect(w.text()).not.toContain('Old Unknown Co');
    expect(w.text()).not.toContain('Won Unknown Co');
    await w.find('#stage-filter').setValue('');
    expect(w.text()).toContain('Won Unknown Co');
  });
});
