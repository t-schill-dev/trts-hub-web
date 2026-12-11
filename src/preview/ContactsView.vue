<script setup lang="ts">
import BaseInput from '../ui/BaseInput.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseButton from '../ui/BaseButton.vue';
import { computed, ref } from 'vue';
import { contacts, toneOf, type Lifecycle } from './sample';
import { usePreview } from './usePreview';
const preview = usePreview();
const tab = ref<'all' | Lifecycle>('all');
const q = ref('');
const stage = ref('');
const source = ref('');
const tabs: { key: 'all' | Lifecycle; label: string }[] = [
  { key: 'all', label: 'All' }, { key: 'Lead', label: 'Leads' }, { key: 'Opportunity', label: 'Opportunities' }, { key: 'Client', label: 'Clients' }, { key: 'Past client', label: 'Past clients' },
];
const countOf = (k: 'all' | Lifecycle) => (k === 'all' ? contacts.length : contacts.filter((c) => c.lifecycle === k).length);
const rows = computed(() =>
  contacts.filter((c) =>
    (tab.value === 'all' || c.lifecycle === tab.value) &&
    (!stage.value || c.stage === stage.value) &&
    (!source.value || c.source === source.value) &&
    (!q.value || `${c.org} ${c.person}`.toLowerCase().includes(q.value.toLowerCase())),
  ),
);
const stageOptions = [...new Set(contacts.map((c) => c.stage))];
const sourceOptions = [...new Set(contacts.map((c) => c.source))];
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Contacts</h1>
      <p class="lead-line">Leads, opportunities and clients in one list (sample).</p>
    </div>
    <div v-if="!preview.readOnly" class="head-actions">
      <BaseButton type="button" variant="secondary" icon="download">Export CSV</BaseButton>
      <BaseButton type="button" icon="plus">Add contact</BaseButton>
    </div>
  </div>

  <div class="seg" role="group" aria-label="Show">
    <BaseButton v-for="t in tabs" :key="t.key" type="button" variant="secondary" :aria-pressed="tab === t.key"
      @click="tab = t.key">{{ t.label }} ({{ countOf(t.key) }})</BaseButton>
  </div>

  <div class="filter-bar">
    <div><label for="q">Search</label><BaseInput id="q" v-model="q" type="search" /></div>
    <div><label for="st">Stage</label>
      <BaseSelect id="st" v-model="stage"><option value="">Any stage</option><option v-for="s in stageOptions" :key="s">{{ s }}</option></BaseSelect></div>
    <div><label for="so">Source</label>
      <BaseSelect id="so" v-model="source"><option value="">Any source</option><option v-for="s in sourceOptions" :key="s">{{ s }}</option></BaseSelect></div>
  </div>

  <section class="card wide-card">
    <p class="hint" role="status">{{ rows.length }} contacts. Select a name to open the record.</p>
    <div class="table-wrap">
      <table class="stack-table">
        <thead>
          <tr><th>Organization</th><th>Main contact</th><th>Category</th><th>Stage or project</th><th>Source</th><th>Next follow-up</th><th>Last activity</th></tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.org">
            <td data-label="Organization">
              <router-link :to="{ name: 'preview-contact' }"><strong>{{ r.org }} (sample)</strong></router-link>
              <div class="row-sub">{{ r.tags.join(' · ') }}</div>
            </td>
            <td data-label="Main contact">{{ r.person }}</td>
            <td data-label="Category"><span class="tag" :class="`tag-${r.lifecycle.toLowerCase().replace(' ', '-')}`">{{ r.lifecycle }}</span></td>
            <td data-label="Stage">{{ r.stage }}</td>
            <td data-label="Source">{{ r.source }}</td>
            <td data-label="Next follow-up"><span class="tag" :class="`tag-${toneOf(r.due)}`">{{ r.due }}</span></td>
            <td data-label="Last activity">{{ r.last }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
