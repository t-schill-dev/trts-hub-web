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
import SortTh from '../../components/SortTh.vue';
import { compareValues, useColumnSort } from '../../lib/useColumnSort';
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
type SortKey = 'client' | 'phase' | 'next' | 'waiting' | 'activity';
const sort = useColumnSort<SortKey>();

const filters = useListFilters({ status: 'all', active: '1' });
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
  const k = sort.key.value;
  const val = (r: ProjectOverviewRow): string | number | null =>
    k === 'client' ? r.clientName : k === 'phase' ? phaseLabel(r.phase) : k === 'next' ? r.nextStep : k === 'waiting' ? rank(r) : r.lastActivityAt ? Date.parse(r.lastActivityAt) : null;
  // No column chosen: waiting on you first is not assumed; newest activity first, as before.
  return list.map((r, i) => ({ r, i })).sort((a, b) => (k ? compareValues(val(a.r), val(b.r), sort.dir.value) : when(b.r) - when(a.r)) || a.i - b.i).map((x) => x.r);
});
const phaseLabel = (p: string) => PHASES.find((x) => x.key === p)?.label ?? p;
const doneText = (m: ProjectOverviewRow['milestones'][number]) =>
  m.done ? `Done${m.doneOn ? `, ${m.doneOn.length === 10 ? formatCalendarShort(m.doneOn) : formatDateShort(m.doneOn)}` : ''}` : 'Not yet';
</script>

<template>
  <div class="record">
    <header class="page-head">
      <div>
        <h1>Projects</h1>
        <p class="lead-line">One row per client project: where it is, who has the next move, and the five milestones. Open a client to change steps; this page and their portal follow.</p>
      </div>
    </header>

    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-else-if="!rows" role="status">Loading…</p>
    <template v-else>
      <FilterBar :filters="filters" label="projects" placeholder="Client, project or step" :status="{ label: 'Show', options: STATUS }" :count="shown.length">
        <template #more><div class="fm-group">
          <span class="fm-label" aria-hidden="true">Finished projects</span>
          <label class="switch-row" for="projects-active-only">
            <input id="projects-active-only" type="checkbox" role="switch" :checked="activeOnly" @change="setActive" />
            <span>Active only</span>
            <span class="switch-state" :class="{ 'is-on': activeOnly }">{{ activeOnly ? 'On' : 'Off: showing all projects' }}</span>
          </label>
        </div></template>
      </FilterBar>
      <p v-if="!rows.length" class="note">{{ activeOnly ? 'No active client projects right now. Turn off Active only to see finished ones.' : 'No client projects yet. Invite a won lead to the portal from the Pipeline to start one.' }}</p>
      <p v-else-if="!shown.length" class="note">No project matches these filters.</p>
      <div v-else class="data-wrap">
        <table class="data-table overview-table">
          <caption class="sr-only">Client projects, with who has the next move and five milestones</caption>
          <thead>
            <tr>
              <SortTh label="Client" :sorted="sort.ariaSort('client')" @sort="sort.click('client')" />
              <SortTh label="Phase" :sorted="sort.ariaSort('phase')" @sort="sort.click('phase')" />
              <SortTh label="Next step" :sorted="sort.ariaSort('next')" @sort="sort.click('next')" />
              <SortTh label="Waiting on" :sorted="sort.ariaSort('waiting')" @sort="sort.click('waiting')" />
              <SortTh label="Last activity" :sorted="sort.ariaSort('activity')" @sort="sort.click('activity', 'desc')" />
              <th v-for="m in MILESTONES" :key="m.key" scope="col" class="ms-head">{{ m.label }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in shown" :key="r.projectId">
              <th scope="row" class="client-cell" data-label="Client">
                <router-link class="name-link" :to="{ name: 'organization-project', params: { id: r.organizationId } }">{{ r.clientName }}</router-link>
                <span class="cell-sub"> · {{ r.projectName }}</span>
              </th>
              <td data-label="Phase">{{ phaseLabel(r.phase) }}</td>
              <td data-label="Next step" class="wrap next-cell">{{ r.nextStep ?? 'Nothing open' }}</td>
              <td data-label="Waiting on">
                <span v-if="r.waitingOn" class="wait-mark"><span class="dot" aria-hidden="true" />{{ r.waitingOn === 'owner' ? 'Waiting on you' : 'Waiting on the client' }}</span>
                <span v-else class="hint">Nobody</span>
                <span v-if="r.overdueSteps > 0" class="cell-sub"> · {{ r.overdueSteps }} {{ r.overdueSteps === 1 ? 'step is' : 'steps are' }} past its date</span>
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
.overview-table .next-cell { min-width: 12rem; max-width: 20rem; }
.ms-head { font-size: var(--text-caption); }
.ms-cell { color: var(--muted); font-size: var(--text-caption); }
.ms-done { color: var(--done-fg); font-weight: 700; }
.wait-mark { display: inline-flex; align-items: center; gap: .4rem; color: var(--waiting-fg); font-weight: 700; }
.dot { width: .7rem; height: .7rem; border-radius: 50%; background: var(--sand-edge); flex: none; }
</style>
