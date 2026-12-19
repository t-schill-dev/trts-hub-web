import { defineStore } from 'pinia';
import type { ClientSummary } from '../lib/adminApi';

/** The most favorites one staff account can hold (owner decision D4, 8 December 2026). */
export const MAX_FAVORITES = 5;
export const FULL_NOTE = `You have ${MAX_FAVORITES} favorites. Remove one first.`;

export type Favorite = { id: string; name: string };

/** Where the list is kept. Today it is this browser (a stand-in): the plan keeps favorites per staff account in the
 *  database (docs/phases/client-tabs-favorites-plan-2026-12-08.md, slice 2). When that table exists only this object
 *  changes: the store and every screen below it stay the same. */
export interface FavoritesStorage {
  read(): Favorite[];
  write(list: Favorite[]): void;
}
export function browserStorage(who: string): FavoritesStorage {
  const key = `trts-hub.favorites.${who.toLowerCase()}`;
  return {
    read() {
      try {
        const raw = JSON.parse(localStorage.getItem(key) ?? '[]');
        return Array.isArray(raw)
          ? raw.filter((x): x is Favorite => !!x && typeof x.id === 'string' && typeof x.name === 'string').slice(0, MAX_FAVORITES)
          : [];
      } catch {
        return [];
      }
    },
    write(list) {
      try { localStorage.setItem(key, JSON.stringify(list)); } catch { /* private mode: the list lasts until the tab closes */ }
    },
  };
}

/** The signed-in staff member's favorite clients, in the order they chose. One row per company (D3). */
export const useFavorites = defineStore('favorites', {
  state: () => ({ items: [] as Favorite[], storage: null as FavoritesStorage | null, hidden: new Set<string>() }),
  getters: {
    isFavorite: (s) => (id: string) => s.items.some((f) => f.id === id),
    full: (s) => s.items.length >= MAX_FAVORITES,
    /** What the sidebar shows: the list without archived or past clients. */
    shown: (s) => s.items.filter((f) => !s.hidden.has(f.id)),
  },
  actions: {
    /** Load this person's list. Called once the session is known. */
    start(who: string, storage: FavoritesStorage = browserStorage(who)) {
      this.storage = storage;
      this.items = storage.read();
    },
    save() {
      this.storage?.write(this.items);
    },
    /** Star a client. A sixth is refused with the note to show; the list stays as it was. */
    add(id: string, name: string): { ok: true } | { ok: false; note: string } {
      if (this.isFavorite(id)) return { ok: true };
      if (this.full) return { ok: false, note: FULL_NOTE };
      this.items = [...this.items, { id, name }];
      this.save();
      return { ok: true };
    },
    remove(id: string) {
      this.items = this.items.filter((f) => f.id !== id);
      this.save();
    },
    toggle(id: string, name: string) {
      if (this.isFavorite(id)) { this.remove(id); return { ok: true as const }; }
      return this.add(id, name);
    },
    move(id: string, by: -1 | 1) {
      const i = this.items.findIndex((f) => f.id === id);
      const j = i + by;
      if (i < 0 || j < 0 || j >= this.items.length) return;
      const next = [...this.items];
      [next[i], next[j]] = [next[j]!, next[i]!];
      this.items = next;
      this.save();
    },
    /** Drag and drop: put a favorite where another one is, counted in the list the sidebar shows (hidden ones keep their place). */
    moveTo(id: string, toIndex: number) {
      const target = this.shown[toIndex];
      const from = this.items.findIndex((f) => f.id === id);
      const to = target ? this.items.findIndex((f) => f.id === target.id) : -1;
      if (from < 0 || to < 0 || from === to) return;
      const next = [...this.items];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item!);
      this.items = next;
      this.save();
    },
    /** Archived and past clients drop out of the sidebar, and a renamed client shows its new name. The stored row stays,
     *  so restoring the client brings the favorite back (plan: "Archived or past clients drop out automatically"). */
    reconcile(clients: ClientSummary[]) {
      const byId = new Map(clients.map((c) => [c.id, c]));
      let changed = false;
      for (const f of this.items) {
        const c = byId.get(f.id);
        if (c && c.name !== f.name) { f.name = c.name; changed = true; }
      }
      if (changed) this.save();
      this.hidden = new Set(this.items.filter((f) => { const c = byId.get(f.id); return !!c && (c.archivedAt !== null || c.status === 'closed'); }).map((f) => f.id));
    },
    clear() {
      this.items = [];
      this.storage = null;
      this.hidden = new Set();
    },
  },
});
