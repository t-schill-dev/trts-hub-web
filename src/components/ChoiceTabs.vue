<script setup lang="ts">
import BaseSelect from '../ui/BaseSelect.vue';
import ToggleButton from '../ui/ToggleButton.vue';
// One bar of choices for staff lists (All, Leads, Clients ...). From 48rem up it shows the glass pills; on a phone the
// pills wrapped into several rows, so it shows one drop-down instead, with the count beside each name.
// `items[].count` is optional. The chosen key comes back through update:modelValue.
export interface ChoiceItem { key: string; label: string; count?: number | null }
const props = defineProps<{ items: ChoiceItem[]; modelValue: string; label: string }>();
const emit = defineEmits<{ 'update:modelValue': [key: string] }>();
const selectId = `choice-${Math.random().toString(36).slice(2, 8)}`;
const text = (i: ChoiceItem) => (i.count === undefined || i.count === null ? i.label : `${i.label} (${i.count})`);
function onSelect(e: Event) {
  emit('update:modelValue', (e.target as HTMLSelectElement).value);
}
defineExpose({ props });
</script>

<template>
  <div class="choice-tabs">
    <div class="glass-track choice-pills" role="group" :aria-label="label">
      <ToggleButton v-for="i in items" :key="i.key" class="glass-pill" :aria-pressed="modelValue === i.key" @click="emit('update:modelValue', i.key)">
        {{ i.label }}<template v-if="i.count !== undefined && i.count !== null">{{ ' ' }}<span class="count">{{ i.count }}</span></template>
      </ToggleButton>
    </div>
    <div class="choice-select">
      <label :for="selectId" class="choice-label">{{ label }}</label>
      <BaseSelect :id="selectId" :value="modelValue" @change="onSelect">
        <option v-for="i in items" :key="i.key" :value="i.key" :selected="i.key === modelValue">{{ text(i) }}</option>
      </BaseSelect>
    </div>
  </div>
</template>

<style scoped>
.choice-tabs { min-width: 0; }
.choice-select { display: none; align-items: center; gap: .5rem; }
.choice-label { font-weight: 700; }
.choice-select select { width: auto; min-width: 12rem; max-width: 100%; margin: 0; }
@media (max-width: 47.99rem) {
  .choice-pills { display: none; }
  .choice-select { display: flex; }
  .choice-select select { flex: 1; }
}
</style>
