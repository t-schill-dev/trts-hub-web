import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import FavoriteStar from '../components/FavoriteStar.vue';
import FavoriteNavRow from '../components/FavoriteNavRow.vue';
import { FULL_NOTE, MAX_FAVORITES, browserStorage, useFavorites } from '../stores/favorites';

const client = (id: string, name: string, extra: object = {}) => ({ id, name, archivedAt: null, status: 'active', ...extra }) as never;

describe('favorite clients', () => {
  beforeEach(() => { localStorage.clear(); setActivePinia(createPinia()); });

  it('keeps one row per company, in the order chosen, per signed-in person', () => {
    const f = useFavorites();
    f.start('saige@trts.example');
    f.add('a', 'Harbor Health'); f.add('b', 'Pine Camp'); f.add('a', 'Harbor Health');
    expect(f.items.map((x) => x.id)).toEqual(['a', 'b']);
    f.move('b', -1);
    expect(f.items.map((x) => x.id)).toEqual(['b', 'a']);
    f.move('b', -1); // already first: nothing moves
    expect(f.items.map((x) => x.id)).toEqual(['b', 'a']);
    f.moveTo('a', 0); // drag and drop: dropped on the first row
    expect(f.items.map((x) => x.id)).toEqual(['a', 'b']);
    f.moveTo('a', 1);
    expect(f.items.map((x) => x.id)).toEqual(['b', 'a']);
    // a new store for the same person reads the same list; another person starts empty
    setActivePinia(createPinia());
    const again = useFavorites(); again.start('saige@trts.example');
    expect(again.items.map((x) => x.id)).toEqual(['b', 'a']);
    setActivePinia(createPinia());
    const other = useFavorites(); other.start('assistant@trts.example');
    expect(other.items).toEqual([]);
  });

  it('refuses a sixth favorite and says why', () => {
    const f = useFavorites();
    f.start('x@trts.example');
    for (let i = 0; i < MAX_FAVORITES; i++) expect(f.add(`o${i}`, `Org ${i}`)).toEqual({ ok: true });
    expect(f.add('extra', 'One too many')).toEqual({ ok: false, note: FULL_NOTE });
    expect(f.items).toHaveLength(MAX_FAVORITES);
    f.remove('o0');
    expect(f.add('extra', 'One too many')).toEqual({ ok: true });
  });

  it('hides archived clients and renames from the client list, and the favorite returns on restore', () => {
    const f = useFavorites();
    f.start('x@trts.example');
    f.add('a', 'Old name'); f.add('b', 'Pine Camp');
    f.reconcile([client('a', 'New name'), client('b', 'Pine Camp', { archivedAt: '2026-12-01T00:00:00Z' })]);
    expect(f.shown.map((x) => x.name)).toEqual(['New name']);
    expect(f.items).toHaveLength(2); // the row stays
    f.reconcile([client('a', 'New name'), client('b', 'Pine Camp')]);
    expect(f.shown).toHaveLength(2);
  });

  it('ignores a damaged stored list', () => {
    localStorage.setItem('trts-hub.favorites.x@trts.example', '{"not":"a list"}');
    expect(browserStorage('x@trts.example').read()).toEqual([]);
    localStorage.setItem('trts-hub.favorites.x@trts.example', 'nope');
    expect(browserStorage('x@trts.example').read()).toEqual([]);
  });

  it('the star toggles, and a sixth shows the note and stays off', async () => {
    const f = useFavorites();
    f.start('x@trts.example');
    for (let i = 0; i < MAX_FAVORITES; i++) f.add(`o${i}`, `Org ${i}`);
    const w = mount(FavoriteStar, { props: { organizationId: 'extra', name: 'Extra Co' } });
    const btn = w.get('button');
    expect(btn.attributes('aria-pressed')).toBe('false');
    await btn.trigger('click');
    expect(w.text()).toContain(FULL_NOTE);
    expect(btn.attributes('aria-pressed')).toBe('false');
    f.remove('o0');
    await btn.trigger('click');
    expect(btn.attributes('aria-pressed')).toBe('true');
    expect(w.text()).not.toContain(FULL_NOTE);
  });

  it('a sidebar row names the client, shows the unread count and links to the client and its messages', async () => {
    const Empty = { template: '<div />' };
    const router = createRouter({ history: createMemoryHistory(), routes: [
      { path: '/admin/records/:id', name: 'organization-project', component: Empty },
      { path: '/admin/preview-client', name: 'admin-preview-client', component: Empty },
    ] });
    router.push({ name: 'organization-project', params: { id: 'a' } });
    await router.isReady();
    const f = useFavorites(); f.start('x@trts.example'); f.add('a', 'Harbor Health');
    const w = mount(FavoriteNavRow, { props: { id: 'a', name: 'Harbor Health', unread: 3, first: true, last: true }, global: { plugins: [router] } });
    await flushPromises();
    expect(w.text()).toContain('Harbor Health');
    expect(w.find('.fav-link').attributes('aria-current')).toBe('page');
    expect(w.find('.fav-badge').text()).toContain('3');
    expect(w.find('.fav-badge').attributes('href')).toContain('tab=messages');
    expect(w.find('.fav-more').attributes('aria-label')).toBe('Actions for Harbor Health');
  });
});
