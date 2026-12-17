<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import BaseInput from '../ui/BaseInput.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseButton from '../ui/BaseButton.vue';
import ToggleButton from '../ui/ToggleButton.vue';
import FilterMenu from './FilterMenu.vue';
import type { ListFilters } from '../lib/useListFilters';
// The one filter row for staff lists: a search box, the list's main status choice, and any extra
// choices. Its values live in the web address through useListFilters (?q=, ?status=, ?<key>=), so a
// view can be bookmarked. Pass the object useListFilters returned; the list filters its own rows.
//   <FilterBar :filters="filters" label="clients" :status="{ label: 'Show', options }" :count="rows.length" />
interface Option { value: string; label: string }
const props = defineProps<{
  filters: ListFilters<Record<string, string>>;
  /** What the list holds, plural, for labels and the result count ("clients"). */
  label: string;
  /** The main choice, shown as a row of toggle buttons. Its key in the address is `status`. */
  status?: { label: string; options: Option[] };
  /** More choices, each a drop-down, keyed by its name in the address. */
  extras?: { key: string; label: string; options: Option[] }[];
  /** How many rows are showing now; read out politely when it changes. */
  count?: number;
  placeholder?: string;
}>();

// The box types freely; the address follows a moment later so each key press is not a navigation.
const text = ref(props.filters.values.q);
let timer: ReturnType<typeof setTimeout> | undefined;
watch(() => props.filters.values.q, (q) => { if (q !== text.value) text.value = q; });
function typed(v: string | number | undefined) {
  text.value = String(v ?? '');
  clearTimeout(timer);
  timer = setTimeout(() => props.filters.set('q', text.value), 250);
}
function now() {
  clearTimeout(timer);
  props.filters.set('q', text.value);
}
function clear() {
  clearTimeout(timer);
  text.value = '';
  props.filters.reset();
}
onBeforeUnmount(() => clearTimeout(timer));
const searchId = `filter-q-${Math.random().toString(36).slice(2, 8)}`;
</script>

<template>
  <form role="search" :aria-label="`Filter ${label}`" @submit.prevent="now">
    <FilterMenu :active="filters.activeCount.value">
      <template #lead>
        <div class="fm-search">
          <label :for="searchId" class="sr-only">Search {{ label }}</label>
          <BaseInput :id="searchId" type="search" :model-value="text" :placeholder="placeholder ? `Search: ${placeholder}` : `Search ${label}`" autocomplete="off" @update:model-value="typed" @keydown.esc="clear" />
        </div>
      </template>
      <template #actions>
        <slot />
        <BaseButton v-if="filters.isFiltered.value" type="button" variant="link" class="fb-clear" @click="clear">Clear filters</BaseButton>
        <p v-if="count !== undefined" class="fb-count hint" role="status">{{ count }} {{ label }} shown</p>
      </template>
      <div v-if="status" class="fm-group" role="group" :aria-label="status.label">
        <span class="fm-label" aria-hidden="true">{{ status.label }}</span>
        <div class="fb-choices glass-track">
          <ToggleButton v-for="o in status.options" :key="o.value" type="button" class="glass-pill" :aria-pressed="filters.values.status === o.value" @click="filters.set('status', o.value)">{{ o.label }}</ToggleButton>
        </div>
      </div>
      <div v-for="x in extras ?? []" :key="x.key" class="fm-group">
        <label class="fm-label" :for="`${searchId}-${x.key}`">{{ x.label }}</label>
        <BaseSelect :id="`${searchId}-${x.key}`" :value="filters.values[x.key]" @change="(e: Event) => filters.set(x.key, (e.target as HTMLSelectElement).value)">
          <option v-for="o in x.options" :key="o.value" :value="o.value" :selected="o.value === filters.values[x.key]">{{ o.label }}</option>
        </BaseSelect>
      </div>
      <slot name="more" />
    </FilterMenu>
  </form>
</template>

<style scoped>
.fb-count { margin: 0; }
</style>
