<script setup lang="ts">
import PortalIcon from './PortalIcon.vue';
import FilterBar from './FilterBar.vue';
import SortTh from './SortTh.vue';
import { compareValues, useColumnSort } from '../lib/useColumnSort';
import { matchesSearch, useListFilters } from '../lib/useListFilters';
import FavoriteStar from './FavoriteStar.vue';
import { useFavorites } from '../stores/favorites';
import { useTeamUnread } from '../stores/teamUnread';
import '../preview/preview.css';
import { computed, onMounted, ref } from 'vue';
import { adminApi, clientProgress, explain, formatDate, type ClientSummary } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import { useSession } from '../stores/session';
import type { CrmBoardCard } from '../contract';

const session = useSession();
const clients = ref<ClientSummary[] | null>(null);
/** Won leads not yet added as a client: they wait here, on top, until "Invite to portal" is done. */
const pending = ref<CrmBoardCard[]>([]);
const problem = ref('');
const favorites = useFavorites();
const team = useTeamUnread();

/** Late items (3 or more business days overdue) per client, from the owner's overdue list. */
const lateBy = ref<Record<string, number>>({});
const lateOf = (c: ClientSummary) => lateBy.value[c.id] ?? 0;
// Filters live in the address: ?q= search, ?status=you|client|late. Sorting is in the column headers.
const filters = useListFilters({ status: 'all' });
type SortKey = 'name' | 'status' | 'stage' | 'project' | 'signin' | 'people' | 'signins' | 'steps' | 'flags';
const sort = useColumnSort<SortKey>();
const STATUS = [
  { value: 'all', label: 'All' },
  { value: 'you', label: 'Waiting on you' },
  { value: 'client', label: 'Waiting on the client' },
  { value: 'late', label: 'Late items' },
];
const waitingYou = (c: ClientSummary) => c.status !== 'draft' && c.waitingOn === 'owner';
const waitingClient = (c: ClientSummary) => c.status !== 'draft' && c.waitingOn !== 'owner' && (c.waitingOn === 'client' || !c.lastClientSignIn);
const visible = computed(() => {
  const st = filters.values.status;
  const rows = (clients.value ?? []).filter((c) =>
    matchesSearch(filters.needle.value, c.name, c.projectName) &&
    (st === 'late' ? lateOf(c) > 0 : st === 'you' ? waitingYou(c) : st === 'client' ? waitingClient(c) : true));
  // Reading order: most late items first inside each section. Ties keep the order the list came in.
  return rows.map((c, i) => ({ c, i })).sort((a, b) => lateOf(b.c) - lateOf(a.c) || a.i - b.i).map((x) => x.c);
});
/** Sections, in the order the owner reads them: what needs you, what waits on the client, work in progress, not invited.
 *  Archived clients are past clients: they leave this list and are found (and restored) in Contacts. */
const isArchived = (c: ClientSummary) => c.archivedAt !== null || c.status === 'closed';
const groups = computed(() => {
  const rows = visible.value;
  const active = rows.filter((c) => !isArchived(c));
  return [
    { key: 'you', label: 'Waiting on you', tone: 'waiting', rows: active.filter((c) => c.status !== 'draft' && c.waitingOn === 'owner') },
    { key: 'client', label: 'Waiting on the client', tone: 'waiting', rows: active.filter((c) => c.status !== 'draft' && c.waitingOn !== 'owner' && (c.waitingOn === 'client' || !c.lastClientSignIn)) },
    { key: 'progress', label: 'Project in progress', tone: 'working', rows: active.filter((c) => c.status !== 'draft' && c.waitingOn !== 'owner' && c.waitingOn !== 'client' && c.lastClientSignIn) },
    { key: 'draft', label: 'Not invited yet', tone: 'later', rows: active.filter((c) => c.status === 'draft') },
  ].filter((g) => g.rows.length);
});
/** One flat list in reading order: what needs you first, the group named in its Status cell. */
const flatByGroup = computed(() => groups.value.flatMap((g) => g.rows.map((c) => ({ c, label: g.label, tone: g.tone }))));
type FlatRow = (typeof flatByGroup.value)[number];
const sortValue = (r: FlatRow, k: SortKey): string | number | null => {
  const c = r.c;
  switch (k) {
    case 'name': return c.name;
    case 'status': return r.label;
    case 'stage': return progress(c).label;
    case 'project': return c.projectName;
    case 'signin': return c.lastClientSignIn ? Date.parse(c.lastClientSignIn) : null;
    case 'people': return c.peopleActive;
    case 'signins': return c.signInsThisMonth;
    case 'steps': return c.openSteps;
    case 'flags': return lateOf(c) + c.overdueSteps;
  }
};
/** Column sort replaces the section order; with no column chosen the list keeps its reading order. */
const flat = computed(() => {
  const k = sort.key.value;
  if (!k) return flatByGroup.value;
  return flatByGroup.value.map((r, i) => ({ r, i })).sort((a, b) => compareValues(sortValue(a.r, k), sortValue(b.r, k), sort.dir.value) || a.i - b.i).map((x) => x.r);
});
const shownCount = computed(() => groups.value.reduce((n, g) => n + g.rows.length, 0));

const progress = (c: ClientSummary) => clientProgress({ status: c.status, signedIn: c.lastClientSignIn !== null, phase: c.phase });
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
    <h1 id="clients-heading">Clients</h1>
    <p class="lead-line">Clients you have won and are working with. Leads and past clients are in Contacts.</p>
  </div>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  <!-- Phones have no sidebar, so favorites sit here as a row of chips that scrolls sideways. -->
  <nav v-if="favorites.shown.length" class="fav-chips" aria-label="Favorite clients">
    <router-link v-for="f in favorites.shown" :key="f.id" class="fav-chip" :to="{ name: 'organization-project', params: { id: f.id } }">
      <span class="fav-chip-tile" aria-hidden="true">{{ f.name.trim().charAt(0).toUpperCase() }}</span>{{ f.name }}
      <span v-if="team.byClient[f.id]" class="nav-badge">{{ team.byClient[f.id] }}<span class="sr-only"> unread</span></span>
    </router-link>
  </nav>
  <div v-if="clients !== null && clients.length > 0" class="client-filters">
    <FilterBar :filters="filters" label="clients" placeholder="Name or project" :status="{ label: 'Show', options: STATUS }" :count="shownCount">
      <router-link class="button-link secondary fm-end" :to="{ name: 'organizations' }"><PortalIcon name="plus" />Add organization</router-link>
    </FilterBar>
  </div>
  <div v-else class="stage-bar" role="group" aria-label="Add">
    <span class="bar-spacer" />
    <router-link class="button-link secondary" :to="{ name: 'organizations' }"><PortalIcon name="plus" />Add organization</router-link>
  </div>
  <section v-if="pending.length" class="card pending-clients" aria-labelledby="pending-heading">
    <h2 id="pending-heading">Won, waiting to be invited to the portal <span class="row-sub">{{ pending.length }}</span></h2>
    <p class="hint">These contacts are in Won on the Pipeline. Once you invite them they leave the Pipeline and show in the list below.</p>
    <ul class="row-list">
      <li v-for="p in pending" :key="p.dealId">
        <span class="row-main">
          <router-link :to="{ name: 'organization', params: { id: p.organizationId } }"><strong>{{ p.organizationName }}</strong></router-link>
          <span class="row-sub">{{ p.contactName ?? 'No contact' }}{{ p.source ? ` · ${p.source}` : '' }}</span>
        </span>
        <router-link v-if="session.isOwner" class="button-link" :to="{ name: 'organization-invite', params: { leadId: p.organizationId } }">
          <PortalIcon name="plus" />Invite to portal<span class="sr-only"> {{ p.organizationName }}</span>
        </router-link>
        <span v-else class="tag tag-waiting">Pending: owner invites</span>
      </li>
    </ul>
  </section>
  <p v-if="clients === null && !problem" role="status">Loading clients…</p>
  <p v-else-if="clients !== null && clients.length === 0">No clients yet. Add an organization, then invite it to the portal.</p>
  <p v-else-if="clients !== null && visible.length === 0 && filters.values.status === 'late' && !filters.values.q">No client has late items right now.</p>
  <p v-else-if="clients !== null && visible.length === 0">No client matches these filters.</p>
  <template v-else-if="clients !== null">
    <div class="data-wrap">
      <table class="data-table clients-table">
        <caption class="sr-only">Clients, most urgent first unless a column is chosen</caption>
        <thead>
          <tr>
            <SortTh label="Client" :sorted="sort.ariaSort('name')" @sort="sort.click('name')" />
            <SortTh label="Status" :sorted="sort.ariaSort('status')" @sort="sort.click('status')" />
            <SortTh label="Stage" :sorted="sort.ariaSort('stage')" @sort="sort.click('stage')" />
            <SortTh label="Project" :sorted="sort.ariaSort('project')" @sort="sort.click('project')" />
            <SortTh label="Last sign-in" :sorted="sort.ariaSort('signin')" @sort="sort.click('signin', 'desc')" />
            <SortTh class="num" label="People" :sorted="sort.ariaSort('people')" @sort="sort.click('people', 'desc')" />
            <SortTh class="num" label="Sign-ins this month" :sorted="sort.ariaSort('signins')" @sort="sort.click('signins', 'desc')" />
            <SortTh class="num" label="Open steps" :sorted="sort.ariaSort('steps')" @sort="sort.click('steps', 'desc')" />
            <SortTh label="Flags" :sorted="sort.ariaSort('flags')" @sort="sort.click('flags', 'desc')" />
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in flat" :key="row.c.id" class="client-row">
            <th scope="row">
              <router-link class="name-link" :to="{ name: 'organization-project', params: { id: row.c.id } }">{{ row.c.name }}</router-link>
              <FavoriteStar :organization-id="row.c.id" :name="row.c.name" />
            </th>
            <td><span class="status-word" :class="`tone-${row.tone}`">{{ row.label }}</span></td>
            <td><span class="badge" :class="`stage-${progress(row.c).tone}`">{{ progress(row.c).label }}</span></td>
            <td>{{ row.c.projectName ?? 'No open project' }}<span v-if="row.c.notInvited > 0" class="cell-sub"> · Not invited yet: {{ row.c.notInvited }}</span></td>
            <td>{{ formatDate(row.c.lastClientSignIn) }}</td>
            <td class="num">{{ row.c.peopleActive }}<span class="sr-only"> of {{ row.c.peopleLimit }}</span></td>
            <td class="num">{{ row.c.signInsThisMonth }}</td>
            <td class="num">{{ row.c.openSteps }}</td>
            <td>
              <span v-if="lateOf(row.c) > 0" class="tag tag-overdue">Late items: {{ lateOf(row.c) }}</span>
              <span v-if="row.c.overdueSteps > 0" class="tag tag-overdue">Overdue steps: {{ row.c.overdueSteps }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="hint archived-note">Archived clients are in <router-link :to="{ name: 'organizations', query: { tab: 'past_client' } }">Contacts, Past clients</router-link>, where you can restore them.</p>
  </template>
</template>

<style scoped>
.client-filters { margin: 1rem 0 1rem; }
.status-word { font-weight: 700; }
.tone-waiting { color: var(--waiting-fg); }
.tone-working { color: var(--working-fg); }
.tone-later { color: var(--later-fg); }
.clients-table th[scope='row'] { display: table-cell; }
</style>
