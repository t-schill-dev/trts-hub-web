<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { CrmContactRow, CrmStage } from '../../contract';
import { CATEGORY_LABEL, ORIGIN_SHORT, STAGE_LABEL, categoryOf, followUp, portalStageText, type Category } from '../../lib/crm';
import { formatDate } from '../../lib/format';
import AddLeadForm from '../../components/AddLeadForm.vue';
import ContactQuickEdit from '../../components/ContactQuickEdit.vue';
import { useSession } from '../../stores/session';
import '../../preview/preview.css';

const session = useSession();
const adding = ref(false);
async function added() {
  adding.value = false;
  rows.value = await adminApi.crmContacts();
}
const rows = ref<CrmContactRow[]>([]);
/** The row whose stage and follow-up are open for editing (owner only). */
const editing = ref('');
/** After a quick edit, refresh the list quietly so the row shows the new stage and follow-up. */
async function reload() {
  try { rows.value = await adminApi.crmContacts(); } catch { /* the row panel already said what went wrong */ }
}
const loading = ref(true);
const problem = ref('');
const tab = ref<'all' | Category>('all');
const q = ref('');
const stageFilter = ref('');
const sourceFilter = ref('');
const followFilter = ref<'' | 'overdue' | 'today' | 'soon'>('');
const sources = computed(() => [...new Set(rows.value.map((r) => r.source).filter((x): x is string => !!x))].sort());
const stageOptions = Object.entries(STAGE_LABEL) as [CrmStage, string][];

onMounted(async () => {
  try {
    rows.value = await adminApi.crmContacts();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load contacts. Please reload.';
  } finally {
    loading.value = false;
  }
});

const tabs = [
  { key: 'all', label: 'All' }, { key: 'lead', label: 'Leads' }, { key: 'opportunity', label: 'Opportunities' },
  { key: 'client', label: 'Clients' }, { key: 'past_client', label: 'Past clients' }, { key: 'closed', label: 'Later' },
] as const;
const cat = (r: CrmContactRow) => categoryOf(r.lifecycle, r.stage);
// Later holds Nurture and Lost leads; Leads holds the rest of the lead stages.
const isLater = (r: CrmContactRow) => r.stage === 'nurture' || r.stage === 'lost';
const inTab = (r: CrmContactRow, t: 'all' | Category) =>
  t === 'all' ? true : t === 'closed' ? isLater(r) : cat(r) === t && !(t === 'lead' && isLater(r));
const count = (k: (typeof tabs)[number]['key']) => rows.value.filter((r) => inTab(r, k)).length;
const shown = computed(() =>
  rows.value.filter((r) =>
    inTab(r, tab.value) &&
    (!q.value || `${r.name} ${r.contactName ?? ''} ${r.emails.join(' ')}`.toLowerCase().includes(q.value.toLowerCase())) &&
    (!stageFilter.value || r.stage === stageFilter.value) &&
    (!sourceFilter.value || (r.source ?? '') === sourceFilter.value) &&
    (!followFilter.value || tone(r) === followFilter.value),
  ),
);
const restoring = ref('');
const restored = ref('');
// Restore a past client: they become a client again. Portal access does not come back by itself; invite them again.
async function restore(r: CrmContactRow) {
  restoring.value = r.organizationId;
  problem.value = '';
  restored.value = '';
  try {
    await adminApi.archiveClient(r.organizationId, false);
    restored.value = `${r.name} is a client again. They do not have portal access yet: invite them again from their record, then start a project.`;
    rows.value = await adminApi.crmContacts();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That client was not restored. Please try again.';
  } finally {
    restoring.value = '';
  }
}
const tone = (r: CrmContactRow) => { const t = followUp(r.followUpOn).tone; return t === 'none' ? 'soon' : t; };
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Contacts</h1>
      <p class="lead-line">Everyone in one list: leads, opportunities, clients and past clients.</p>
    </div>
    <div v-if="session.isOwner" class="head-actions">
      <button type="button" @click="adding = !adding">{{ adding ? 'Close' : 'Add contact' }}</button>
    </div>
  </div>
  <AddLeadForm v-if="adding" @saved="added" @cancel="adding = false" />
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  <p v-if="restored" class="ok" role="status">{{ restored }}</p>
  <p v-if="loading" role="status">Loading contacts…</p>
  <template v-else>
    <div class="seg" role="group" aria-label="Show">
      <button v-for="t in tabs" :key="t.key" type="button" class="chip" :aria-pressed="tab === t.key"
        @click="tab = t.key">{{ t.label }} <span class="count">{{ count(t.key) }}</span></button>
    </div>
    <div class="filter-bar">
      <div><label for="q">Search</label><input id="q" v-model="q" type="search" aria-describedby="q-hint" /><span id="q-hint" class="hint">Name, company or email</span></div>
      <div><label for="source-filter">Source</label>
        <select id="source-filter" v-model="sourceFilter">
          <option value="">All sources</option>
          <option v-for="s2 in sources" :key="s2" :value="s2">{{ s2 }}</option>
        </select>
      </div>
      <div><label for="follow-filter">Next follow-up</label>
        <select id="follow-filter" v-model="followFilter">
          <option value="">Any</option>
          <option value="overdue">Overdue</option>
          <option value="today">Today</option>
          <option value="soon">Coming up</option>
        </select>
      </div>
      <div><label for="stage-filter">Stage</label>
        <select id="stage-filter" v-model="stageFilter">
          <option value="">All stages</option>
          <option v-for="[key, label] in stageOptions" :key="key" :value="key">{{ label }}</option>
        </select>
      </div>
    </div>
    <section class="card wide-card">
      <p class="hint" role="status">{{ shown.length }} contacts. Select a name to open the record.</p>
      <div class="table-wrap">
        <table class="stack-table">
          <thead><tr><th>Organization</th><th>Main contact</th><th>Category</th><th>Stage</th><th>Source</th><th>Next follow-up</th><th>Last activity</th><th v-if="tab === 'past_client'"><span class="sr-only">Restore</span></th><th v-else-if="session.isOwner"><span class="sr-only">Edit</span></th></tr></thead>
          <tbody>
            <template v-for="r in shown" :key="r.organizationId">
            <tr :class="{ editing: editing === r.organizationId }">
              <td data-label="Organization">
                <router-link :to="{ name: 'admin-contact', params: { id: r.organizationId } }"><strong>{{ r.name }}</strong></router-link>
                <div v-if="r.tags.length" class="row-sub">{{ r.tags.join(' · ') }}</div>
              </td>
              <td data-label="Main contact"><template v-if="r.contactName">{{ r.contactName }}</template><span v-else class="hint">Not chosen</span></td>
              <td data-label="Category"><span class="tag" :class="`tag-${cat(r).replace('_', '-')}`">{{ CATEGORY_LABEL[cat(r)] }}</span></td>
              <td data-label="Stage">{{ r.portalStage ? portalStageText(r.portalStage) : r.stage ? STAGE_LABEL[r.stage] : '' }}</td>
              <td data-label="Source">{{ r.source ?? '' }}<div v-if="r.origin" class="row-sub">{{ ORIGIN_SHORT[r.origin] }}</div></td>
              <td data-label="Next follow-up"><span v-if="r.followUpOn" class="tag" :class="`tag-${tone(r)}`">{{ followUp(r.followUpOn).text }}</span><span v-else class="hint">None</span></td>
              <td data-label="Last activity">{{ r.lastActivityAt ? formatDate(r.lastActivityAt) : '' }}</td>
              <td v-if="tab === 'past_client'" data-label="Restore">
                <button type="button" class="secondary" :disabled="restoring === r.organizationId" @click="restore(r)">Restore<span class="sr-only"> {{ r.name }}</span></button>
              </td>
              <td v-else-if="session.isOwner" data-label="Edit">
                <button type="button" class="secondary" :aria-expanded="editing === r.organizationId"
                  @click="editing = editing === r.organizationId ? '' : r.organizationId">
                  {{ editing === r.organizationId ? 'Done' : 'Edit' }}<span class="sr-only"> stage and follow-up for {{ r.name }}</span>
                </button>
              </td>
            </tr>
            <tr v-if="editing === r.organizationId" class="quick-edit-row">
              <td colspan="8">
                <ContactQuickEdit :organization-id="r.organizationId" :name="r.name" @changed="reload" @close="editing = ''" />
              </td>
            </tr>
            </template>
          </tbody>
        </table>
      </div>
      <p v-if="!shown.length" class="note">Nothing here yet.</p>
    </section>
  </template>
</template>

<style scoped>
tr.editing > td { border-bottom: 0; }
/* Row buttons (Edit, Restore) never wrap onto two lines. */
td[data-label='Edit'], td[data-label='Restore'] { width: 1%; white-space: nowrap; }
.quick-edit-row > td { padding-top: 0; }
@media (max-width: 48rem) { .quick-edit-row > td::before { display: none; } }
</style>
