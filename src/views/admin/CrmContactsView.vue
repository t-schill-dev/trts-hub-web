<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { CrmContactRow } from '../../contract';
import { CATEGORY_LABEL, ORIGIN_SHORT, STAGE_LABEL, categoryOf, followUp, type Category } from '../../lib/crm';
import { formatDate } from '../../lib/format';
import '../../preview/preview.css';

const rows = ref<CrmContactRow[]>([]);
const loading = ref(true);
const problem = ref('');
const tab = ref<'all' | Category>('all');
const q = ref('');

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
  { key: 'client', label: 'Clients' }, { key: 'past_client', label: 'Past clients' }, { key: 'closed', label: 'Lost' },
] as const;
const cat = (r: CrmContactRow) => categoryOf(r.lifecycle, r.stage);
const count = (k: (typeof tabs)[number]['key']) => (k === 'all' ? rows.value.length : rows.value.filter((r) => cat(r) === k).length);
const shown = computed(() =>
  rows.value.filter((r) =>
    (tab.value === 'all' || cat(r) === tab.value) &&
    (!q.value || `${r.name} ${r.contactName ?? ''}`.toLowerCase().includes(q.value.toLowerCase())),
  ),
);
const tone = (r: CrmContactRow) => { const t = followUp(r.followUpOn).tone; return t === 'none' ? 'soon' : t; };
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Contacts</h1>
      <p class="lead-line">Everyone in one list: leads, opportunities, clients and past clients.</p>
    </div>
  </div>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  <p v-if="loading" role="status">Loading contacts…</p>
  <template v-else>
    <div class="seg" role="group" aria-label="Show">
      <button v-for="t in tabs" :key="t.key" type="button" class="secondary" :aria-pressed="tab === t.key"
        @click="tab = t.key">{{ t.label }} ({{ count(t.key) }})</button>
    </div>
    <div class="filter-bar single"><div><label for="q">Search</label><input id="q" v-model="q" type="search" /></div></div>
    <section class="card wide-card">
      <p class="hint" role="status">{{ shown.length }} contacts. Select a name to open the record.</p>
      <div class="table-wrap">
        <table class="stack-table">
          <thead><tr><th>Organization</th><th>Main contact</th><th>Category</th><th>Stage</th><th>Source</th><th>Next follow-up</th><th>Last activity</th></tr></thead>
          <tbody>
            <tr v-for="r in shown" :key="r.organizationId">
              <td data-label="Organization">
                <router-link :to="{ name: 'admin-contact', params: { id: r.organizationId } }"><strong>{{ r.name }}</strong></router-link>
                <div v-if="r.tags.length" class="row-sub">{{ r.tags.join(' · ') }}</div>
              </td>
              <td data-label="Main contact">{{ r.contactName ?? '' }}</td>
              <td data-label="Category"><span class="tag" :class="`tag-${cat(r).replace('_', '-')}`">{{ CATEGORY_LABEL[cat(r)] }}</span></td>
              <td data-label="Stage">{{ r.stage ? STAGE_LABEL[r.stage] : '' }}</td>
              <td data-label="Source">{{ r.source ?? '' }}<div v-if="r.origin" class="row-sub">{{ ORIGIN_SHORT[r.origin] }}</div></td>
              <td data-label="Next follow-up"><span class="tag" :class="`tag-${tone(r)}`">{{ followUp(r.followUpOn).text }}</span></td>
              <td data-label="Last activity">{{ r.lastActivityAt ? formatDate(r.lastActivityAt) : '' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="!shown.length" class="note">Nothing here yet.</p>
    </section>
  </template>
</template>
