<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import BaseInput from '../ui/BaseInput.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseButton from '../ui/BaseButton.vue';
import ToggleButton from '../ui/ToggleButton.vue';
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
  <form class="filter-bar" role="search" :aria-label="`Filter ${label}`" @submit.prevent="now">
    <div class="fb-field fb-search">
      <label :for="searchId">Search {{ label }}</label>
      <BaseInput :id="searchId" type="search" :model-value="text" :placeholder="placeholder" autocomplete="off" @update:model-value="typed" @keydown.esc="clear" />
    </div>
    <div v-if="status" class="fb-field" role="group" :aria-label="status.label">
      <span class="fb-label" aria-hidden="true">{{ status.label }}</span>
      <div class="fb-choices">
        <ToggleButton v-for="o in status.options" :key="o.value" type="button" class="fb-choice" :aria-pressed="filters.values.status === o.value" @click="filters.set('status', o.value)">{{ o.label }}</ToggleButton>
      </div>
    </div>
    <div v-for="x in extras ?? []" :key="x.key" class="fb-field">
      <label :for="`${searchId}-${x.key}`">{{ x.label }}</label>
      <BaseSelect :id="`${searchId}-${x.key}`" :value="filters.values[x.key]" @change="(e: Event) => filters.set(x.key, (e.target as HTMLSelectElement).value)">
        <option v-for="o in x.options" :key="o.value" :value="o.value" :selected="o.value === filters.values[x.key]">{{ o.label }}</option>
      </BaseSelect>
    </div>
    <slot />
    <BaseButton v-if="filters.isFiltered.value" type="button" variant="link" class="fb-clear" @click="clear">Clear filters</BaseButton>
    <p v-if="count !== undefined" class="fb-count hint" role="status">{{ count }} {{ label }} shown</p>
  </form>
</template>

<style scoped>
.filter-bar { display: flex; flex-wrap: wrap; align-items: flex-end; gap: .75rem 1rem; margin: 0 0 1rem; }
.fb-field { display: flex; flex-direction: column; gap: .25rem; min-width: 0; }
.fb-search { flex: 1 1 14rem; max-width: 24rem; }
.fb-label { font-size: var(--text-small, .9rem); color: var(--ink-soft, inherit); }
.fb-choices { display: flex; flex-wrap: wrap; gap: .5rem; }
.fb-choice {
  min-height: 44px; margin: 0; padding: 0 1rem; color: var(--navy); font-weight: 400; cursor: pointer;
  background: var(--white); border: 1px solid var(--pebble); border-radius: var(--radius-button);
}
.fb-choice:hover { background: var(--sea-soft); border-color: var(--navy); }
.fb-choice[aria-pressed='true'] { background: var(--navy); border-color: var(--navy); color: var(--white); font-weight: 700; }
.fb-count { margin: 0; align-self: center; }
@media (max-width: 767px) { .fb-search { max-width: none; flex-basis: 100%; } }
</style>
