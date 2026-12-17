// Filters for a list, kept in the web address so a view can be bookmarked or shared (no saved views).
// One convention for every list:
//   ?q=harbor            free-text search (always available)
//   ?status=waiting      the list's main choice (omit it and the list's default shows)
//   ?<key>=<value>       any extra filter the list names in its defaults
// A value equal to its default is left out of the address, so a clean list has a clean address.
// Other parameters in the address (a tab, for example) are left alone.
//
//   const filters = useListFilters({ status: 'all', step: '' });
//   filters.values.q, filters.values.status, filters.values.step   // always strings
//   filters.set('status', 'paid'); filters.reset(); filters.isFiltered.value
//
// Without a router (a unit test, a preview) the same API works on local state.
import { computed, getCurrentInstance, reactive, type ComputedRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';

export type FilterDefaults = Record<string, string>;

export interface ListFilters<T extends FilterDefaults> {
  /** Current values: `q`, `status` (when the list names one) and every extra, always strings. */
  values: T & { q: string };
  set(key: keyof T | 'q', value: string): void;
  setMany(next: Partial<T & { q: string }>): void;
  /** Back to the defaults. */
  reset(): void;
  /** True when anything differs from its default. */
  isFiltered: ComputedRef<boolean>;
  /** How many choices other than the search differ from their default (the badge on the Filters button). */
  activeCount: ComputedRef<number>;
  /** The lower-cased, trimmed search text, ready to compare with. */
  needle: ComputedRef<string>;
}

/** Plain helper for the common case: does this text contain the search? An empty search matches everything. */
export const matchesSearch = (needle: string, ...parts: (string | null | undefined)[]) =>
  !needle || parts.some((p) => !!p && p.toLowerCase().includes(needle));

export function useListFilters<T extends FilterDefaults>(defaults: T): ListFilters<T> {
  const all = { q: '', ...defaults } as T & { q: string };
  const keys = Object.keys(all) as (keyof typeof all & string)[];
  const hasRouter = !!getCurrentInstance()?.appContext.config.globalProperties.$router;
  const route = hasRouter ? useRoute() : null;
  const router = hasRouter ? useRouter() : null;
  const local = reactive<Record<string, string>>({ ...all });

  const read = (k: string): string => {
    if (!route) return local[k]!;
    const v = route.query[k];
    const s = Array.isArray(v) ? v[0] : v;
    return typeof s === 'string' ? s : all[k]!;
  };
  const values = reactive({}) as T & { q: string };
  for (const k of keys) Object.defineProperty(values, k, { enumerable: true, get: () => read(k) });

  function write(next: Record<string, string>) {
    if (!router || !route) {
      Object.assign(local, next);
      return;
    }
    const query: Record<string, unknown> = { ...route.query };
    for (const [k, v] of Object.entries(next)) {
      if (v === all[k] || v === '') delete query[k];
      else query[k] = v;
    }
    // replace, not push: typing in the search box must not fill the browser's back button.
    void router.replace({ path: route.path, query: query as never, hash: route.hash });
  }

  return {
    values,
    set: (key, value) => write({ [key as string]: value }),
    setMany: (next) => write(next as Record<string, string>),
    reset: () => write(Object.fromEntries(keys.map((k) => [k, all[k]!]))),
    isFiltered: computed(() => keys.some((k) => read(k) !== all[k])),
    activeCount: computed(() => keys.filter((k) => k !== 'q' && read(k) !== all[k]).length),
    needle: computed(() => read('q').trim().toLowerCase()),
  };
}
