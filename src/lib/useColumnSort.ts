import { ref } from 'vue';

// Column sorting for every list in the hub, the same on every page (reference: Contacts).
// Click a column header to sort by it, click it again to reverse, a third click puts the list back in its own order.
// The list sorts itself: read `key` and `dir`, and keep the order the list came in when `key` is ''.
export type SortDir = 'asc' | 'desc';

export function useColumnSort<K extends string>() {
  const key = ref<'' | K>('');
  const dir = ref<SortDir>('asc');
  /** `first` is the direction of the first click: dates and counts usually read best newest or biggest first. */
  function click(k: K, first: SortDir = 'asc') {
    if (key.value !== k) {
      key.value = k;
      dir.value = first;
    } else if (dir.value === first) {
      dir.value = first === 'asc' ? 'desc' : 'asc';
    } else {
      key.value = '';
      dir.value = 'asc';
    }
  }
  const ariaSort = (k: K) => (key.value !== k ? 'none' : dir.value === 'asc' ? 'ascending' : 'descending');
  return { key, dir, click, ariaSort };
}

/** Compare two values for a sort: empty values (null, undefined, '') always go last, whichever way the list is sorted. */
export function compareValues(a: string | number | null | undefined, b: string | number | null | undefined, dir: SortDir): number {
  const empty = (v: unknown) => v === null || v === undefined || v === '';
  if (empty(a) && empty(b)) return 0;
  if (empty(a)) return 1;
  if (empty(b)) return -1;
  const d = dir === 'asc' ? 1 : -1;
  if (typeof a === 'number' && typeof b === 'number') return d * (a - b);
  return d * String(a).localeCompare(String(b), undefined, { sensitivity: 'base', numeric: true });
}
