<script setup lang="ts">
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

const visible = computed(() =>
  (clients.value ?? []).filter((c) => showArchived.value || c.archivedAt === null),
);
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
      <router-link class="button-link" :to="{ name: 'admin-new-client' }">Add client</router-link>
    </div>
  </div>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  <p v-if="notice" class="notice" role="status">{{ notice }}</p>
  <p v-if="clients !== null && archivedCount > 0" class="hint">
    <label class="archive-toggle"><input v-model="showArchived" type="checkbox" /> Show archived clients ({{ archivedCount }})</label>
  </p>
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
          Add client<span class="sr-only"> {{ p.organizationName }}</span>
        </router-link>
        <span v-else class="tag tag-waiting">Pending: owner adds client</span>
      </li>
    </ul>
  </section>
  <p v-if="clients === null && !problem" role="status">Loading clients…</p>
  <p v-else-if="clients !== null && clients.length === 0">No clients yet. Use <strong>Add client</strong> to set up the first one.</p>
  <p v-else-if="clients !== null && visible.length === 0">No active clients. Tick “Show archived clients” to see the archived ones.</p>
  <ul v-else-if="clients !== null" class="card client-list" aria-labelledby="clients-heading">
    <li v-for="c in visible" :key="c.id" class="client-row">
      <div class="client-name">
        <router-link :to="{ name: 'admin-client', params: { id: c.id } }">{{ c.name }}</router-link>
        <span class="badge" :class="{ draft: progress(c).tone === 'draft' || progress(c).tone === 'pending' }">{{ progress(c).label }}</span>
        <span v-if="c.archivedAt" class="badge">Archived</span>
      </div>
      <div class="row-actions client-action">
        <router-link v-if="!c.archivedAt" class="button-link secondary" :to="{ name: 'admin-client', params: { id: c.id } }">
          Open<span class="sr-only"> {{ c.name }}</span>
        </router-link>
        <button v-else type="button" class="secondary" :disabled="busy" @click="setArchived(c, false)">
          Restore<span class="sr-only"> {{ c.name }}</span>
        </button>
      </div>
      <ul class="facts">
        <li v-if="c.waitingOn"><span class="tag" :class="c.waitingOn === 'owner' ? 'tag-waiting' : 'tag-later'">{{ c.waitingOn === 'owner' ? 'Waiting on you' : 'Waiting on the client' }}</span></li>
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
