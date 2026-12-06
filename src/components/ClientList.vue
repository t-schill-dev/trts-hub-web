<script setup lang="ts">
import PortalIcon from './PortalIcon.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseButton from '../ui/BaseButton.vue';
import '../preview/preview.css';
import { computed, onMounted, ref } from 'vue';
import { adminApi, clientProgress, explain, formatDate, type ClientSummary } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import { useSession } from '../stores/session';
import type { CrmBoardCard } from '../contract';

const session = useSession();
const clients = ref<ClientSummary[] | null>(null);
/** Won leads not yet added as a client: they wait here, on top, until "Add client" is done. */
const pending = ref<CrmBoardCard[]>([]);
const problem = ref('');
const showArchived = ref(false);
const notice = ref('');
const busy = ref(false);

/** Late items (3 or more business days overdue) per client, from the owner's overdue list. */
const lateBy = ref<Record<string, number>>({});
const lateOf = (c: ClientSummary) => lateBy.value[c.id] ?? 0;
const onlyLate = ref(false);
/** Late first by default (the plan: overdue items move to the top of your list). */
const sortBy = ref<'name' | 'late'>('late');
const visible = computed(() => {
  const rows = (clients.value ?? []).filter((c) => (showArchived.value || c.archivedAt === null) && (!onlyLate.value || lateOf(c) > 0));
  // Stable: ties keep the order the list came in.
  return sortBy.value === 'late' ? rows.map((c, i) => ({ c, i })).sort((a, b) => lateOf(b.c) - lateOf(a.c) || a.i - b.i).map((x) => x.c) : rows;
});
const lateClients = computed(() => (clients.value ?? []).filter((c) => c.archivedAt === null && lateOf(c) > 0).length);
const archivedCount = computed(() => (clients.value ?? []).filter((c) => c.archivedAt !== null).length);

const progress = (c: ClientSummary) => clientProgress({ status: c.status, signedIn: c.lastClientSignIn !== null, phase: c.phase });
async function setArchived(c: ClientSummary, archived: boolean) {
  busy.value = true;
  notice.value = '';
  try {
    await adminApi.archiveClient(c.id, archived);
    notice.value = archived ? `${c.name} is archived.` : `${c.name} is back on the list. Portal access is still off: invite them again to turn it on.`;
    clients.value = await adminApi.listClients();
  } catch (e) {
    problem.value = explain(e instanceof ApiError ? e.code : 'unknown');
  } finally {
    busy.value = false;
  }
}

onMounted(async () => {
  adminApi.crmBoard()
    .then((cards) => (pending.value = cards.filter((c) => c.stage === 'won' && c.lifecycle === 'lead')))
    .catch(() => (pending.value = []));
  // The late counts are an extra: the list works without them.
  adminApi.overdue()
    .then((r) => {
      const by: Record<string, number> = {};
      for (const i of r.items) by[i.organizationId] = (by[i.organizationId] ?? 0) + 1;
      lateBy.value = by;
    })
    .catch(() => (lateBy.value = {}));
  try {
    clients.value = await adminApi.listClients();
  } catch (e) {
    problem.value = explain(e instanceof ApiError ? e.code : 'unknown');
  }
});
</script>

<template>
  <div class="page-head">
    <h1 id="clients-heading">All clients</h1>
    <div class="row-actions">
      <router-link :to="{ name: 'admin-steps' }">Default onboarding steps</router-link>
      <router-link class="button-link" :to="{ name: 'admin-new-client' }"><PortalIcon name="plus" />Add client</router-link>
    </div>
  </div>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  <p v-if="notice" class="notice" role="status">{{ notice }}</p>
  <p v-if="clients !== null && archivedCount > 0" class="hint">
    <label class="archive-toggle"><input v-model="showArchived" type="checkbox" /> Show archived clients ({{ archivedCount }})</label>
  </p>
  <div v-if="clients !== null && clients.length > 0" class="late-controls" role="group" aria-label="Late items">
    <label class="archive-toggle"><input v-model="onlyLate" type="checkbox" /> Only clients with late items ({{ lateClients }})</label>
    <label for="client-sort">Sort by</label>
    <BaseSelect id="client-sort" v-model="sortBy">
      <option value="late">Most late items first</option>
      <option value="name">Order of the list</option>
    </BaseSelect>
  </div>
  <section v-if="pending.length" class="card pending-clients" aria-labelledby="pending-heading">
    <h2 id="pending-heading">Won, waiting to be added as a client <span class="row-sub">{{ pending.length }}</span></h2>
    <p class="hint">These contacts are in Won on the Pipeline. Once you add them as a client they leave the Pipeline and show in the list below.</p>
    <ul class="row-list">
      <li v-for="p in pending" :key="p.dealId">
        <span class="row-main">
          <router-link :to="{ name: 'admin-contact', params: { id: p.organizationId } }"><strong>{{ p.organizationName }}</strong></router-link>
          <span class="row-sub">{{ p.contactName ?? 'No contact' }}{{ p.source ? ` · ${p.source}` : '' }}</span>
        </span>
        <router-link v-if="session.isOwner" class="button-link" :to="{ name: 'admin-invite', params: { leadId: p.organizationId } }">
          <PortalIcon name="plus" />Add client<span class="sr-only"> {{ p.organizationName }}</span>
        </router-link>
        <span v-else class="tag tag-waiting">Pending: owner adds client</span>
      </li>
    </ul>
  </section>
  <p v-if="clients === null && !problem" role="status">Loading clients…</p>
  <p v-else-if="clients !== null && clients.length === 0">No clients yet. Use <strong>Add client</strong> to set up the first one.</p>
  <p v-else-if="clients !== null && visible.length === 0 && onlyLate">No client has late items right now.</p>
  <p v-else-if="clients !== null && visible.length === 0">No active clients. Tick “Show archived clients” to see the archived ones.</p>
  <ul v-else-if="clients !== null" class="card client-list" aria-labelledby="clients-heading">
    <li v-for="c in visible" :key="c.id" class="client-row">
      <div class="client-name">
        <router-link :to="{ name: 'admin-client', params: { id: c.id } }">{{ c.name }}</router-link>
        <span class="badge" :class="`stage-${progress(c).tone}`">{{ progress(c).label }}</span>
        <span v-if="c.archivedAt" class="badge">Archived</span>
      </div>
      <div class="row-actions client-action">
        <router-link v-if="!c.archivedAt" class="button-link secondary" :to="{ name: 'admin-client', params: { id: c.id } }">
          <PortalIcon name="external" />Open<span class="sr-only"> {{ c.name }}</span>
        </router-link>
        <BaseButton v-else type="button" variant="secondary" :disabled="busy" @click="setArchived(c, false)" icon="undo">
          Restore<span class="sr-only"> {{ c.name }}</span>
        </BaseButton>
      </div>
      <ul class="facts">
        <li v-if="c.waitingOn"><span class="tag" :class="c.waitingOn === 'owner' ? 'tag-waiting' : 'tag-later'">{{ c.waitingOn === 'owner' ? 'Waiting on you' : 'Waiting on the client' }}</span></li>
        <li v-if="lateOf(c) > 0"><span class="tag tag-overdue">Late items: {{ lateOf(c) }}</span></li>
        <li v-if="c.overdueSteps > 0"><span class="tag tag-overdue">Overdue steps: {{ c.overdueSteps }}</span></li>
        <li v-if="c.projectName">Project: {{ c.projectName }}</li>
        <li>People: {{ c.peopleActive }} of {{ c.peopleLimit }}</li>
        <li v-if="c.notInvited > 0">Not invited yet: {{ c.notInvited }}</li>
        <li>Last client sign-in: {{ formatDate(c.lastClientSignIn) }}</li>
        <li>This month: {{ c.signInsThisMonth }} sign-ins, {{ c.codesThisMonth }} codes</li>
        <li>Open steps: {{ c.openSteps }}</li>
      </ul>
    </li>
  </ul>
</template>

<style scoped>
.late-controls { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem 1rem; margin: .5rem 0 1rem; }
.late-controls select { min-height: 44px; }
.late-controls .archive-toggle { display: inline-flex; align-items: center; gap: .5rem; min-height: 44px; }
</style>
