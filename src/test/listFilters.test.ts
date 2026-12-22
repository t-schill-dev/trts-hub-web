import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FilterBar from '../components/FilterBar.vue';
import { matchesSearch, useListFilters, type ListFilters } from '../lib/useListFilters';

async function setupWith(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/list', component: { template: '<div />' } }] });
  await router.push(path);
  await router.isReady();
  let filters!: ListFilters<{ status: string; step: string }>;
  const Host = defineComponent({
    setup() {
      filters = useListFilters({ status: 'all', step: '' });
      return () => h(FilterBar, {
        filters: filters as ListFilters<Record<string, string>>, label: 'clients', count: 3,
        status: { label: 'Show', options: [{ value: 'all', label: 'All' }, { value: 'waiting', label: 'Waiting' }] },
        extras: [{ key: 'step', label: 'Step', options: [{ value: '', label: 'Any step' }, { value: 'agreement', label: 'Agreement' }] }],
      });
    },
  });
  const w = mount(Host, { global: { plugins: [router] } });
  return { router, w, get filters() { return filters; } };
}

describe('useListFilters', () => {
  afterEach(() => vi.useRealTimers());

  it('reads q, status and extras from the address, with defaults when absent', async () => {
    const s = await setupWith('/list?q=harbor&status=waiting');
    expect(s.filters.values).toMatchObject({ q: 'harbor', status: 'waiting', step: '' });
    expect(s.filters.isFiltered.value).toBe(true);
    expect(s.filters.needle.value).toBe('harbor');
  });

  it('writes changes to the address, leaves defaults out and keeps other parameters', async () => {
    const s = await setupWith('/list?tab=past');
    s.filters.set('status', 'waiting');
    await flushPromises();
    expect(s.router.currentRoute.value.query).toEqual({ tab: 'past', status: 'waiting' });
    s.filters.set('status', 'all');
    await flushPromises();
    expect(s.router.currentRoute.value.query).toEqual({ tab: 'past' });
    s.filters.setMany({ q: 'x', step: 'agreement' });
    await flushPromises();
    expect(s.router.currentRoute.value.query).toEqual({ tab: 'past', q: 'x', step: 'agreement' });
    s.filters.reset();
    await flushPromises();
    expect(s.router.currentRoute.value.query).toEqual({ tab: 'past' });
    expect(s.filters.isFiltered.value).toBe(false);
  });

  it('replaces the history entry instead of adding one for each change', async () => {
    const s = await setupWith('/list');
    const replace = vi.spyOn(s.router, 'replace');
    const push = vi.spyOn(s.router, 'push');
    s.filters.set('q', 'a');
    expect(replace).toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it('works on local state when there is no router', () => {
    const Host = defineComponent({ setup() { const f = useListFilters({ status: 'all' }); f.set('status', 'paid'); return () => h('p', f.values.status); } });
    expect(mount(Host).text()).toBe('paid');
  });

  it('matchesSearch ignores case and empty parts, and an empty search matches everything', () => {
    expect(matchesSearch('', 'x')).toBe(true);
    expect(matchesSearch('harb', null, 'Harbor Health')).toBe(true);
    expect(matchesSearch('zzz', 'Harbor', undefined)).toBe(false);
  });
});

describe('FilterBar', () => {
  it('has a labelled search, pressed status button, labelled extra, count, and clears everything', async () => {
    vi.useFakeTimers();
    const s = await setupWith('/list?status=waiting');
    const search = s.w.find('input[type="search"]');
    expect(s.w.find(`label[for="${search.attributes('id')}"]`).text()).toBe('Search clients');
    const pressed = s.w.findAll('button').filter((b) => b.attributes('aria-pressed') === 'true');
    expect(pressed.map((b) => b.text())).toEqual(['Waiting']);
    expect(s.w.find('[role="status"]').text()).toBe('3 clients shown');
    await search.setValue('harbor');
    expect(s.router.currentRoute.value.query.q).toBeUndefined(); // waits for a pause in typing
    vi.advanceTimersByTime(300);
    await flushPromises();
    expect(s.router.currentRoute.value.query).toEqual({ status: 'waiting', q: 'harbor' });
    await s.w.findAll('select').at(-1)!.setValue('agreement');
    await flushPromises();
    expect(s.router.currentRoute.value.query.step).toBe('agreement');
    await s.w.findAll('button').find((b) => b.text() === 'Clear filters')!.trigger('click');
    await flushPromises();
    expect(s.router.currentRoute.value.query).toEqual({});
    expect((s.w.find('input[type="search"]').element as HTMLInputElement).value).toBe('');
  });
});
