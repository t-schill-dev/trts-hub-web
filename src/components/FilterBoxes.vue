<script setup lang="ts" generic="K extends string | number | null">
import ToggleButton from '../ui/ToggleButton.vue';
// A row of large boxes to pick from, styled like the section bar (DESIGN.md, "Section bar"), but for filters:
// buttons with aria-pressed, not links. `multi` lets each box be switched on and off on its own.
interface FilterItem<T> { key: T; label: string; swatch?: string; }
defineProps<{ items: FilterItem<K>[]; label: string; selected: (key: K) => boolean }>();
defineEmits<{ pick: [key: K] }>();
</script>

<template>
  <div class="filter-boxes glass-track scrolls" role="group" :aria-label="label">
    <ToggleButton v-for="i in items" :key="String(i.key)" class="glass-pill" :aria-pressed="selected(i.key)" @click="$emit('pick', i.key)">
      <span v-if="i.swatch" class="swatch" :style="{ background: i.swatch }" aria-hidden="true" />{{ i.label }}
    </ToggleButton>
  </div>
</template>

<style scoped>
.filter-boxes { margin: .25rem 0 1rem; }
.glass-pill[aria-pressed='false'] .swatch { opacity: .4; }
.swatch { width: .9rem; height: .9rem; border-radius: 3px; outline: 2px solid var(--white); }
</style>
