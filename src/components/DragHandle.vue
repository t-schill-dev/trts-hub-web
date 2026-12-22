<script setup lang="ts">
import PortalIcon from './PortalIcon.vue';
// The grip every reorderable row carries. Drag it onto another row, or focus it and press the up or down arrow key
// to move the row one place. The list decides what a move does; this only reports it.
// It is a span with role="button", not a <button>: browsers (Firefox above all) do not start a drag from a real button,
// and a reset of the button's styles can switch dragging off.
defineProps<{ label: string; disabled?: boolean }>();
const emit = defineEmits<{ dragstart: [e: DragEvent]; dragend: [e: DragEvent]; up: []; down: [] }>();
</script>

<template>
  <span class="drag-handle" role="button" :tabindex="disabled ? -1 : 0" :draggable="disabled ? 'false' : 'true'" :aria-disabled="disabled || undefined"
    :aria-label="`Move ${label}. Drag it, or press the up or down arrow key.`" title="Drag to reorder"
    @dragstart="emit('dragstart', $event)" @dragend="emit('dragend', $event)" @click.stop @keydown.up.prevent="emit('up')" @keydown.down.prevent="emit('down')">
    <PortalIcon name="grip" />
  </span>
</template>

<style scoped>
.drag-handle { box-sizing: border-box; flex: none; display: inline-grid; place-content: center; width: 2rem; align-self: stretch; min-height: 2rem; cursor: grab; color: var(--muted); border-radius: var(--radius-panel);
  user-select: none; -webkit-user-select: none; -webkit-user-drag: element; touch-action: none; }
.drag-handle:hover { color: var(--navy); }
.drag-handle:active { cursor: grabbing; }
.drag-handle:focus-visible { outline: 3px solid var(--navy); outline-offset: -3px; }
.drag-handle[aria-disabled='true'] { cursor: default; opacity: .4; }
</style>
