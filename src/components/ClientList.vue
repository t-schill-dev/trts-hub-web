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
const notice = ref('');
const busy = ref(false);

/** Late items (3 or more business days overdue) per client, from the owner's overdue list. */
const lateBy = ref<Record<string, number>>({});
const lateOf = (c: ClientSummary) => lateBy.value[c.id] ?? 0;
const onlyLate = ref(false);
/** Late first by default (the plan: overdue items move to the top of your list). */
const sortBy = ref<'name' | 'late'>('late');
const visible = computed(() => {
  const rows = (clients.value ?? []).filter((c) => !onlyLate.value || lateOf(c) > 0);
  // Stable: ties keep the order the list came in.
  return sortBy.value === 'late' ? rows.map((c, i) => ({ c, i })).sort((a, b) => lateOf(b.c) - lateOf(a.c) || a.i - b.i).map((x) => x.c) : rows;
});
/** Sections, in the order the owner reads them: what needs you, what waits on the client, work in progress, not invited, archive last. */
const isArchived = (c: ClientSummary) => c.archivedAt !== null || c.status === 'closed';
const groups = computed(() => {
  const rows = visible.value;
  const active = rows.filter((c) => !isArchived(c));
  return [
    { key: 'you', label: 'Waiting on you', tone: 'waiting', rows: active.filter((c) => c.status !== 'draft' && c.waitingOn === 'owner') },
    { key: 'client', label: 'Waiting on the client', tone: 'waiting', rows: active.filter((c) => c.status !== 'draft' && c.waitingOn !== 'owner' && (c.waitingOn === 'client' || !c.lastClientSignIn)) },
    { key: 'progress', label: 'Project in progress', tone: 'working', rows: active.filter((c) => c.status !== 'draft' && c.waitingOn !== 'owner' && c.waitingOn !== 'client' && c.lastClientSignIn) },
    { key: 'draft', label: 'Not invited yet', tone: 'later', rows: active.filter((c) => c.status === 'draft') },
    { key: 'archive', label: 'Archive', tone: 'later', rows: rows.filter(isArchived) },
  ].filter((g) => g.rows.length);
});
const lateClients = computed(() => (clients.value ?? []).filter((c) => c.archivedAt === null && lateOf(c) > 0).length);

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
  </div>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  <p v-if="notice" class="notice" role="status">{{ notice }}</p>
  <div class="stage-bar" role="group" aria-label="Late items, sort and add">
    <template v-if="clients !== null && clients.length > 0">
      <label class="archive-toggle"><input v-model="onlyLate" type="checkbox" /> Only clients with late items ({{ lateClients }})</label>
      <label for="client-sort">Sort by</label>
      <BaseSelect id="client-sort" v-model="sortBy">
        <option value="late">Most late items first</option>
        <option value="name">Order of the list</option>
      </BaseSelect>
    </template>
    <span class="bar-spacer" />
    <router-link class="button-link secondary" :to="{ name: 'admin-new-client' }"><PortalIcon name="plus" />Add client</router-link>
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
  <template v-else-if="clients !== null">
    <section v-for="g in groups" :key="g.key" class="stage-section" :class="`tone-${g.tone}`" :aria-labelledby="`grp-${g.key}`">
      <h2 :id="`grp-${g.key}`">{{ g.label }} <span class="stage-count">{{ g.rows.length }}</span></h2>
      <ul class="stage-rows">
        <li v-for="c in g.rows" :key="c.id" class="stage-row client-row" :class="{ 'is-archived': g.key === 'archive' }">
          <div class="stage-main">
            <span class="client-name">
              <router-link :to="{ name: 'admin-client', params: { id: c.id } }">{{ c.name }}</router-link>
              <span class="badge" :class="`stage-${progress(c).tone}`">{{ progress(c).label }}</span>
              <span v-if="lateOf(c) > 0" class="tag tag-overdue">Late items: {{ lateOf(c) }}</span>
              <span v-if="c.overdueSteps > 0" class="tag tag-overdue">Overdue steps: {{ c.overdueSteps }}</span>
            </span>
            <span class="row-sub">{{ c.projectName ?? 'No open project' }} · Last client sign-in: {{ formatDate(c.lastClientSignIn) }}<template v-if="c.notInvited > 0"> · Not invited yet: {{ c.notInvited }}</template></span>
          </div>
          <dl class="stage-stats">
            <div class="stat"><dt>People</dt><dd>{{ c.peopleActive }}<span class="sr-only"> of {{ c.peopleLimit }}</span></dd></div>
            <div class="stat"><dt>Sign-ins this month</dt><dd>{{ c.signInsThisMonth }}</dd></div>
            <div class="stat"><dt>Open steps</dt><dd>{{ c.openSteps }}</dd></div>
          </dl>
          <div class="stage-action">
            <router-link v-if="!c.archivedAt" class="button-link secondary icon-only" title="Open" :to="{ name: 'admin-client', params: { id: c.id } }">
              <PortalIcon name="arrowRight" /><span class="sr-only">Open {{ c.name }}</span>
            </router-link>
            <BaseButton v-else type="button" variant="secondary" :disabled="busy" @click="setArchived(c, false)" icon="undo">
              Restore<span class="sr-only"> {{ c.name }}</span>
            </BaseButton>
          </div>
        </li>
      </ul>
    </section>
  </template>
</template>
