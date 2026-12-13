<script setup lang="ts">
import BaseInput from '../ui/BaseInput.vue';
import ToggleButton from '../ui/ToggleButton.vue';
// The Inbox filter row: view tabs (All, Comments, Messages, Tasks) with counts, the filters (Open, Unread, Waiting
// on you, Done) with counts, and a search box. It keeps nothing itself: `q`, `tab` and `filter` live in the address
// and this row only reads them and says when they change.
import { ref, watch } from 'vue';
import type { InboxItemsFilter, InboxItemsTab } from '../contract';

const props = defineProps<{
  q: string;
  tab: InboxItemsTab;
  filter: InboxItemsFilter;
  tabCounts: Record<InboxItemsTab, number> | null;
  filterCounts: Record<InboxItemsFilter, number> | null;
}>();
const emit = defineEmits<{ 'update:q': [string]; 'update:tab': [InboxItemsTab]; 'update:filter': [InboxItemsFilter] }>();
const TABS: { key: InboxItemsTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'comments', label: 'Comments' },
  { key: 'messages', label: 'Messages' },
  { key: 'tasks', label: 'Tasks' },
];
const FILTERS: { key: InboxItemsFilter; label: string }[] = [
  { key: 'open', label: 'Open' },
  { key: 'unread', label: 'Unread' },
  { key: 'waiting', label: 'Waiting on you' },
  { key: 'done', label: 'Done' },
];
const text = ref(props.q);
watch(() => props.q, (v) => (text.value = v));
let timer: ReturnType<typeof setTimeout> | undefined;
function typed() {
  clearTimeout(timer);
  timer = setTimeout(() => emit('update:q', text.value.trim()), 250);
}
</script>

<template>
  <div class="inbox-filters">
    <div class="filter-tabs view-tabs" role="group" aria-label="View">
      <ToggleButton v-for="t in TABS" :key="t.key" class="filter-tab" :aria-pressed="tab === t.key" @click="emit('update:tab', t.key)">
        {{ t.label }}<template v-if="tabCounts">{{ ' ' }}<span class="n">{{ tabCounts[t.key] }}</span></template>
      </ToggleButton>
    </div>
    <div class="filter-tabs" role="group" aria-label="Filter">
      <ToggleButton v-for="f in FILTERS" :key="f.key" class="filter-tab filter-chip" :aria-pressed="filter === f.key" @click="emit('update:filter', f.key)">
        {{ f.label }}<template v-if="filterCounts && f.key !== 'open'">{{ ' ' }}<span class="n">{{ filterCounts[f.key] }}</span></template>
      </ToggleButton>
    </div>
    <form role="search" class="filter-search" @submit.prevent="emit('update:q', text.trim())">
      <label for="inbox-search" class="sr-only">Search the inbox</label>
      <BaseInput id="inbox-search" v-model="text" type="search" placeholder="Search client, project or text" maxlength="100" autocomplete="off" @input="typed" />
    </form>
  </div>
</template>

<style scoped>
.inbox-filters { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; margin: 0 0 12px; }
.filter-tabs { display: flex; flex-wrap: wrap; gap: 8px; }
.filter-tab {
  min-height: 44px; margin: 0; padding: 0 1rem; color: var(--navy); background: var(--white); cursor: pointer;
  border: 1px solid var(--pebble); border-radius: var(--radius-button); font-weight: 400;
}
.filter-chip { border-radius: 999px; }
.filter-tab:hover { background: var(--sea-soft); border-color: var(--navy); }
.filter-tab[aria-pressed='true'] { background: var(--navy); border-color: var(--navy); color: var(--white); font-weight: 700; }
.n { font-weight: 700; }
.filter-search { flex: 1 1 240px; min-width: 0; max-width: 24rem; }
.filter-search :deep(input) { width: 100%; }
</style>
