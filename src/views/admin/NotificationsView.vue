<script setup lang="ts">
import BaseButton from '../../ui/BaseButton.vue';
// Notifications (staff): one running list of what clients wrote, newest first, in Messages, a step, a part of
// the project or a requirement. Each line leads to the client's page. Once read, delete it from here: your own
// list only, the client's message stays where it was written. Team messages are not here, they are in Messages.
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { adminApi } from '../../lib/adminApi';
import { itemLink } from '../../lib/clientItems';
import { loadProjectNames } from '../../lib/projectNames';
import ClientItemRow from '../../components/ClientItemRow.vue';
import FilterBar from '../../components/FilterBar.vue';
import { matchesSearch, useListFilters } from '../../lib/useListFilters';
import { useTeamUnread } from '../../stores/teamUnread';
import type { ClientItem } from '../../contract';

const router = useRouter();
const team = useTeamUnread();
const items = ref<ClientItem[] | null>(null);
const picked = ref<Set<string>>(new Set());
const problem = ref('');
const busy = ref(false);

// Filters live in the address: ?q= search, ?status=unread, ?area=message|step|deliverable|requirement.
const filters = useListFilters({ status: 'all', area: 'all' });
const STATUS = [{ value: 'all', label: 'All' }, { value: 'unread', label: 'Unread' }];
const EXTRAS = [{ key: 'area', label: 'Where', options: [
  { value: 'all', label: 'Anywhere' }, { value: 'message', label: 'Messages' }, { value: 'step', label: 'Steps' },
  { value: 'deliverable', label: 'Project parts' }, { value: 'requirement', label: 'Requirements' }] }];
const shown = computed(() => (items.value ?? []).filter((n) =>
  (filters.values.status !== 'unread' || !n.read) &&
  (filters.values.area === 'all' || n.area === filters.values.area) &&
  matchesSearch(filters.needle.value, n.organizationName, n.authorName, n.preview, n.context, projects.value[n.organizationId])));
const unread = computed(() => (items.value ?? []).filter((n) => !n.read).length);
const allPicked = computed(() => shown.value.length > 0 && shown.value.every((n) => picked.value.has(n.id)));
const pickedIds = computed(() => [...picked.value]);

const projects = ref<Record<string, string>>({});
async function load() {
  try {
    const r = await adminApi.clientItems();
    items.value = r.items;
    if (r.items.length) projects.value = await loadProjectNames();
    team.take(r.unread);
    picked.value = new Set([...picked.value].filter((id) => r.items.some((n) => n.id === id)));
  } catch {
    problem.value = 'We could not load notifications. Please reload the page.';
  }
}
onMounted(load);

async function run(fn: () => Promise<unknown>) {
  busy.value = true;
  problem.value = '';
  try {
    await fn();
    await load();
  } catch {
    problem.value = 'That did not save. Please try again.';
  } finally {
    busy.value = false;
  }
}
const toggle = (id: string, on: boolean) => {
  const s = new Set(picked.value);
  if (on) s.add(id);
  else s.delete(id);
  picked.value = s;
};
const toggleAll = (on: boolean) => (picked.value = on ? new Set(shown.value.map((n) => n.id)) : new Set());
const mark = (ids: string[], read: boolean) => run(() => adminApi.clientItemsMark(ids, read));
const remove = (ids: string[]) => run(async () => {
  await adminApi.clientItemsDelete(ids);
  picked.value = new Set();
});
async function open(n: ClientItem) {
  if (!n.read) await adminApi.clientItemsMark([n.id], true).catch(() => undefined);
  router.push(itemLink(n));
}
</script>

<template>
  <div class="record">
    <header class="page-head">
      <div>
        <h1>Notifications</h1>
        <p class="lead-line">What clients wrote, newest first. Click a row to open the exact place. Once you have read it, delete it here. The message itself stays.</p>
      </div>
    </header>

    <section class="panel" aria-labelledby="notif">
      <h2 id="notif">Client messages and comments</h2>
      <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      <p v-if="!items && !problem" role="status">Loading…</p>
      <p v-else-if="items && !items.length" class="hint">Nothing here. When a client writes in Messages, a step, their project or a requirement, it shows up here.</p>
      <template v-else-if="items">
        <p class="hint" role="status">{{ unread ? `${unread} unread.` : 'You have read everything.' }}</p>
        <FilterBar :filters="filters" label="notifications" placeholder="Client, name or words" :status="{ label: 'Show', options: STATUS }" :extras="EXTRAS" :count="shown.length" />
        <div class="bulk">
          <label class="pick-all"><input type="checkbox" :checked="allPicked" @change="toggleAll(($event.target as HTMLInputElement).checked)" /> Select all</label>
          <BaseButton v-if="pickedIds.length" type="button" variant="secondary" :disabled="busy" icon="check" title="Mark the selected notifications as read" @click="mark(pickedIds, true)">Read</BaseButton>
          <BaseButton v-if="pickedIds.length" type="button" variant="secondary" :disabled="busy" icon="bell" title="Mark the selected notifications as unread" @click="mark(pickedIds, false)">Unread</BaseButton>
          <BaseButton v-if="pickedIds.length" type="button" variant="danger" :disabled="busy" icon="trash" title="Delete the selected notifications. The messages stay." @click="remove(pickedIds)">Delete {{ pickedIds.length }}</BaseButton>
          <BaseButton v-else-if="unread" type="button" variant="secondary" :disabled="busy" icon="check" title="Mark every notification as read" @click="mark([], true)">All read</BaseButton>
        </div>
        <p v-if="!shown.length" class="hint">Nothing matches these filters.</p>
        <div v-else class="notif-list">
          <ClientItemRow v-for="n in shown" :key="n.id" :item="n" :project="projects[n.organizationId]" :busy="busy" selectable :picked="picked.has(n.id)"
            @open="open" @toggle-read="(x) => mark([x.id], !x.read)" @remove="(x) => remove([x.id])" @pick="(x, on) => toggle(x.id, on)" />
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.bulk { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 0 0 8px; }
.pick-all { display: inline-flex; gap: 8px; align-items: center; margin-right: 8px; }
.notif-list { border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }
.notif-list > :last-child { border-bottom: 0; }
</style>
