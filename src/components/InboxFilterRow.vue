<script setup lang="ts">
import BaseInput from '../ui/BaseInput.vue';
import ToggleButton from '../ui/ToggleButton.vue';
// The Inbox filter row: a search box and the tabs. It keeps nothing itself: `q` and `status` live in the address
// (the same names every list uses), and this row only reads them and says when they change. Kept small and local
// on purpose, so the shared filter bar can replace it without touching the Inbox.
import { ref, watch } from 'vue';

export type InboxStatus = 'all' | 'unread' | 'waiting';
const props = defineProps<{ q: string; status: InboxStatus; counts: Record<InboxStatus, number> | null }>();
const emit = defineEmits<{ 'update:q': [string]; 'update:status': [InboxStatus] }>();
const TABS: { key: InboxStatus; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'waiting', label: 'Waiting on you' },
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
    <div class="filter-tabs" role="group" aria-label="Show">
      <ToggleButton v-for="t in TABS" :key="t.key" class="filter-tab" :aria-pressed="status === t.key" @click="emit('update:status', t.key)">
        {{ t.label }}<template v-if="counts && counts[t.key]">{{ ' ' }}<span class="n">{{ counts[t.key] }}</span></template>
      </ToggleButton>
    </div>
    <form role="search" class="filter-search" @submit.prevent="emit('update:q', text.trim())">
      <label for="inbox-search" class="sr-only">Search the inbox</label>
      <BaseInput id="inbox-search" v-model="text" type="search" placeholder="Search client, project or message" maxlength="100" autocomplete="off" @input="typed" />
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
.filter-tab:hover { background: var(--sea-soft); border-color: var(--navy); }
.filter-tab[aria-pressed='true'] { background: var(--navy); border-color: var(--navy); color: var(--white); font-weight: 700; }
.n { font-weight: 700; }
.filter-search { flex: 1 1 240px; min-width: 0; }
.filter-search :deep(input) { width: 100%; }
</style>
