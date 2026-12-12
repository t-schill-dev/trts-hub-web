<script setup lang="ts">
import '../../preview/preview.css';
// Projects overview: one row per client project, read in a single call. Client, phase, next step, who has the
// ball (amber mark and words, never red), last activity and five fixed milestones, each "Done" or "Not yet" in words.
// Filters live in the address (?q=, ?status=you|client, ?sort=waiting, ?active=0 to include finished projects).
import { computed, onMounted, ref, watch } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import { PHASES } from '../../copy/client';
import { formatCalendarShort, formatDateShort } from '../../lib/format';
import FilterBar from '../../components/FilterBar.vue';
import { matchesSearch, useListFilters } from '../../lib/useListFilters';
import type { ProjectOverviewRow } from '../../contract';

const MILESTONES = [
  { key: 'contract_signed', label: 'Contract signed' },
  { key: 'intake_received', label: 'Intake received' },
  { key: 'kickoff_done', label: 'Kickoff done' },
  { key: 'first_deliverable_shared', label: 'First deliverable shared' },
  { key: 'invoice_paid', label: 'Invoice paid' },
] as const;
const STATUS = [
  { value: 'all', label: 'All' },
  { value: 'you', label: 'Waiting on you' },
  { value: 'client', label: 'Waiting on the client' },
];
const EXTRAS = [{ key: 'sort', label: 'Sort by', options: [{ value: 'activity', label: 'Last activity' }, { value: 'waiting', label: 'Waiting on you first' }] }];

const filters = useListFilters({ status: 'all', sort: 'activity', active: '1' });
const activeOnly = computed(() => filters.values.active !== '0');
const rows = ref<ProjectOverviewRow[] | null>(null);
const problem = ref('');

async function load() {
  problem.value = '';
  try {
    rows.value = await adminApi.projectsOverview(activeOnly.value);
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load the projects. Please reload.';
  }
}
onMounted(load);
watch(activeOnly, load);
const setActive = (e: Event) => filters.set('active', (e.target as HTMLInputElement).checked ? '1' : '0');

const rank = (r: ProjectOverviewRow) => (r.waitingOn === 'owner' ? 0 : r.waitingOn === 'client' ? 1 : 2);
const shown = computed(() => {
  const list = (rows.value ?? []).filter((r) =>
    matchesSearch(filters.needle.value, r.clientName, r.projectName, r.nextStep) &&
    (filters.values.status === 'all' || (filters.values.status === 'you' ? r.waitingOn === 'owner' : r.waitingOn === 'client')));
  const when = (r: ProjectOverviewRow) => (r.lastActivityAt ? Date.parse(r.lastActivityAt) : 0);
  return list.map((r, i) => ({ r, i })).sort((a, b) =>
    (filters.values.sort === 'waiting' ? rank(a.r) - rank(b.r) : 0) || when(b.r) - when(a.r) || a.i - b.i).map((x) => x.r);
});
const phaseLabel = (p: string) => PHASES.find((x) => x.key === p)?.label ?? p;
const doneText = (m: ProjectOverviewRow['milestones'][number]) =>
  m.done ? `Done${m.doneOn ? `, ${m.doneOn.length === 10 ? formatCalendarShort(m.doneOn) : formatDateShort(m.doneOn)}` : ''}` : 'Not yet';
</script>

<template>
  <div class="record">
    <header class="page-head">
      <div>
        <h1>All projects</h1>
        <p class="lead-line">One row per client project: where it is, who has the next move, and the five milestones. Open a client to change steps; this page and their portal follow.</p>
      </div>
    </header>

    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-else-if="!rows" role="status">Loading…</p>
    <template v-else>
      <FilterBar :filters="filters" label="projects" placeholder="Client, project or step" :status="{ label: 'Show', options: STATUS }" :extras="EXTRAS" :count="shown.length">
        <label class="active-switch"><input type="checkbox" role="switch" :checked="activeOnly" @change="setActive" /> Active only</label>
      </FilterBar>
      <p v-if="!rows.length" class="note">{{ activeOnly ? 'No active client projects right now. Turn off Active only to see finished ones.' : 'No client projects yet. Invite a won lead to the portal from the Pipeline to start one.' }}</p>
      <p v-else-if="!shown.length" class="note">No project matches these filters.</p>
      <div v-else class="table-wrap">
        <table class="stack-table overview-table">
          <caption class="sr-only">Client projects, with who has the next move and five milestones</caption>
          <thead>
            <tr>
              <th scope="col">Client</th><th scope="col">Phase</th><th scope="col">Next step</th><th scope="col">Waiting on</th><th scope="col">Last activity</th>
              <th v-for="m in MILESTONES" :key="m.key" scope="col" class="ms-head">{{ m.label }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in shown" :key="r.projectId">
              <th scope="row" class="client-cell" data-label="Client">
                <router-link :to="{ name: 'admin-client', params: { id: r.organizationId } }">{{ r.clientName }}</router-link>
                <span class="row-sub">{{ r.projectName }}</span>
              </th>
              <td data-label="Phase">{{ phaseLabel(r.phase) }}</td>
              <td data-label="Next step">{{ r.nextStep ?? 'Nothing open' }}</td>
              <td data-label="Waiting on">
                <span v-if="r.waitingOn" class="wait-mark"><span class="dot" aria-hidden="true" />{{ r.waitingOn === 'owner' ? 'Waiting on you' : 'Waiting on the client' }}</span>
                <span v-else class="hint">Nobody</span>
                <span v-if="r.overdueSteps > 0" class="row-sub">{{ r.overdueSteps }} {{ r.overdueSteps === 1 ? 'step is' : 'steps are' }} past its date</span>
              </td>
              <td data-label="Last activity">{{ r.lastActivityAt ? formatDateShort(r.lastActivityAt) : 'None yet' }}</td>
              <td v-for="(m, i) in r.milestones" :key="m.key" :data-label="MILESTONES[i]!.label" class="ms-cell" :class="{ 'ms-done': m.done }">
                <span v-if="m.done" aria-hidden="true" class="tick">&#10003; </span>{{ doneText(m) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>

<style scoped>
.overview-table th, .overview-table td { vertical-align: top; text-align: left; padding: .6rem .5rem; }
.overview-table .client-cell { font-weight: 400; }
.overview-table .client-cell a { font-weight: 700; }
.overview-table .row-sub { display: block; }
.ms-head { font-size: var(--text-caption); }
.ms-cell { color: var(--muted); font-size: var(--text-caption); }
.ms-done { color: var(--done-fg); font-weight: 700; }
.wait-mark { display: inline-flex; align-items: center; gap: .4rem; color: var(--waiting-fg); font-weight: 700; }
.dot { width: .7rem; height: .7rem; border-radius: 50%; background: #d89a4a; flex: none; }
.active-switch { display: inline-flex; align-items: center; gap: .5rem; min-height: 44px; margin: 0; cursor: pointer; }
.active-switch input { width: 1.25rem; height: 1.25rem; }
@media (max-width: 47.99rem) { .overview-table th[scope='row'] { display: block; width: 100%; } }
</style>
