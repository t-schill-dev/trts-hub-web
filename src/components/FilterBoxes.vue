<script setup lang="ts" generic="K extends string | number | null">
import ToggleButton from '../ui/ToggleButton.vue';
// A row of large boxes to pick from, styled like the section bar (DESIGN.md, "Section bar"), but for filters:
// buttons with aria-pressed, not links. `multi` lets each box be switched on and off on its own.
interface FilterItem<T> { key: T; label: string; swatch?: string; }
defineProps<{ items: FilterItem<K>[]; label: string; selected: (key: K) => boolean }>();
defineEmits<{ pick: [key: K] }>();
</script>

<template>
  <div class="filter-boxes" role="group" :aria-label="label">
    <ToggleButton v-for="i in items" :key="String(i.key)" class="filter-box" :aria-pressed="selected(i.key)" @click="$emit('pick', i.key)">
      <span v-if="i.swatch" class="swatch" :style="{ background: i.swatch }" aria-hidden="true" />{{ i.label }}
    </ToggleButton>
  </div>
</template>

<style scoped>
.filter-boxes { display: flex; flex-wrap: wrap; gap: .5rem; margin: .25rem 0 1rem; max-width: 100%; }
.filter-box {
  display: inline-flex; align-items: center; gap: .6rem; min-height: 48px; margin: 0; padding: 0 1.25rem;
  color: var(--navy); font-size: var(--text-body); font-weight: 400; white-space: nowrap; cursor: pointer;
  background: var(--white); border: 1px solid var(--pebble); border-radius: var(--radius-button);
  transition: background-color .15s ease-out, border-color .15s ease-out, color .15s ease-out;
}
.filter-box:hover { background: var(--sea-soft); border-color: var(--navy); }
.filter-box[aria-pressed='true'] { background: var(--navy); border-color: var(--navy); color: var(--white); font-weight: 700; }
.filter-box[aria-pressed='true']:hover { background: var(--navy-hover); }
.filter-box[aria-pressed='false'] .swatch { opacity: .4; }
.swatch { width: .9rem; height: .9rem; border-radius: 3px; outline: 2px solid var(--white); }
@media (max-width: 767px) { .filter-boxes { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; } .filter-box { flex: none; } }
@media (prefers-reduced-motion: reduce) { .filter-box { transition: none; } }
</style>
