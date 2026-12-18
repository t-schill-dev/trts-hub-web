import { computed, ref } from 'vue';

/**
 * Drag-and-drop reordering for one list: pick a row up by its grip, drop it on another row. The row it lands on is
 * where it ends up (counted from 0). Used by every list that can be reordered, so they all behave the same.
 *  - ids: the ids of the rows, in order
 *  - canDrop: rows that cannot take a dropped item (a fixed first row, say) return false
 *  - onMove: called with the dragged id and the place it was dropped on
 */
export function useDragReorder(opts: {
  ids: () => string[];
  canDrop?: (toIndex: number, id: string) => boolean;
  onMove: (id: string, toIndex: number) => unknown;
}) {
  const dragId = ref<string | null>(null);
  /** Set a moment after the drag starts: changing the row's look inside dragstart can make the browser cancel the drag. */
  const lifted = ref<string | null>(null);
  const overIndex = ref<number | null>(null);
  const from = computed(() => (dragId.value ? opts.ids().indexOf(dragId.value) : -1));
  const allowed = (i: number) => !!dragId.value && (opts.canDrop?.(i, dragId.value) ?? true);

  function start(e: DragEvent, id: string) {
    dragId.value = id;
    setTimeout(() => { if (dragId.value === id) lifted.value = id; }, 0);
    if (!e.dataTransfer) return;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
    const row = (e.target as HTMLElement | null)?.closest?.('li');
    if (row) e.dataTransfer.setDragImage?.(row, 16, 24);
  }
  function over(e: DragEvent, i: number) {
    if (!allowed(i)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    overIndex.value = i;
  }
  function end() {
    dragId.value = null;
    lifted.value = null;
    overIndex.value = null;
  }
  async function drop(i: number) {
    const id = dragId.value;
    const was = from.value;
    const ok = allowed(i);
    end();
    if (!id || !ok || was === i) return;
    await opts.onMove(id, i);
  }
  /** Classes for the row at index i: faded while it is the one being dragged, a line where it would land. */
  const rowClass = (i: number, id: string) => ({
    'reorder-dragging': lifted.value === id,
    'reorder-above': overIndex.value === i && !!dragId.value && from.value > i,
    'reorder-below': overIndex.value === i && !!dragId.value && from.value < i,
  });
  return { dragId, overIndex, start, over, drop, end, rowClass };
}
