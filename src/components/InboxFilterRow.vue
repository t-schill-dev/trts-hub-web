<script setup lang="ts">
import BaseInput from '../ui/BaseInput.vue';
import ChoiceTabs from './ChoiceTabs.vue';
import FilterMenu from './FilterMenu.vue';
// The Inbox filter row: view tabs (All, Comments, Messages, Tasks) with counts, the filters (Open, Unread, Waiting
// on you, Done) with counts, and a search box. It keeps nothing itself: `q`, `tab` and `filter` live in the address
// and this row only reads them and says when they change.
import { ref, watch } from 'vue';
import type { InboxItemsFilter, InboxItemsTab } from '../contract';
type InboxFilterKey = InboxItemsFilter;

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
    <ChoiceTabs class="view-tabs" label="View" :model-value="tab" :items="TABS.map((t) => ({ key: t.key, label: t.label, count: tabCounts ? tabCounts[t.key] : undefined }))"
      @update:model-value="(k) => emit('update:tab', k as InboxItemsTab)" />
    <FilterMenu :active="filter === 'open' ? 0 : 1">
      <template #lead>
        <form role="search" class="fm-search" @submit.prevent="emit('update:q', text.trim())">
          <label for="inbox-search" class="sr-only">Search the inbox</label>
          <BaseInput id="inbox-search" v-model="text" type="search" placeholder="Search client, project or text" maxlength="100" autocomplete="off" @input="typed" />
        </form>
      </template>
      <div class="fm-group">
        <span class="fm-label" aria-hidden="true">Show</span>
        <ChoiceTabs label="Show" :model-value="filter" :items="FILTERS.map((f) => ({ key: f.key, label: f.label, count: filterCounts && f.key !== 'open' ? filterCounts[f.key] : undefined }))"
          @update:model-value="(k) => emit('update:filter', k as InboxFilterKey)" />
      </div>
    </FilterMenu>
  </div>
</template>

<style scoped>
</style>
