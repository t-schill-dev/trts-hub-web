<script setup lang="ts">
// One record per organization: a shared header and two tabs, Sales (the CRM
// record) and Client portal (people, steps, files). Each tab is the page it
// was before, under the same route name, so every existing link still lands
// in the right place. The header reads the CRM record; the tabs call
// refreshRecord() after they change something the header shows.
import { computed, provide, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { adminApi } from '../../lib/adminApi';
import type { CrmRecord } from '../../contract';
import { CATEGORY_LABEL, ORIGIN_SHORT, STAGE_LABEL, categoryOf } from '../../lib/crm';

const props = defineProps<{ id: string }>();
const route = useRoute();
const record = ref<CrmRecord | null>(null);
const failed = ref(false);
/** True when the organization has a client page, even if the sales record does not say so. */
const clientPage = ref(false);

async function load() {
  try {
    record.value = await adminApi.crmRecord(props.id);
    failed.value = false;
  } catch {
    // The tab below still loads and explains its own problem.
    failed.value = true;
  }
  // The sales record can lag behind (for example a lead whose deal is Won and
  // who was added to the portal). Ask the client page directly in that case,
  // so the Client portal tab never disappears.
  if (!record.value?.portal) {
    clientPage.value = await adminApi.getClient(props.id).then(() => true, () => false);
  }
}
watch(() => props.id, load, { immediate: true });
provide('refreshRecord', load);

const org = computed(() => record.value?.organization ?? null);
const portal = computed(() => record.value?.portal ?? null);
const category = computed(() => (record.value ? categoryOf(record.value.organization.lifecycle, record.value.deals[0]?.stage ?? null) : 'lead'));
const deal = computed(() => record.value?.deals[0] ?? null);
const onPortal = computed(() => route.name === 'admin-client');
/** Leads have no portal yet; the tab appears once they are invited. */
const hasPortal = computed(() => !!portal.value || clientPage.value || onPortal.value);
/** The Sales tab hides "Invite to portal" when a portal already exists. */
provide('recordHasPortal', hasPortal);
const back = computed(() =>
  hasPortal.value || org.value?.lifecycle === 'client'
    ? { to: { name: 'admin' }, text: 'Back to all clients' }
    : { to: { name: 'admin-contacts' }, text: 'Back to contacts' });
const portalLine = computed(() => {
  const p = portal.value;
  if (!p) return '';
  if (org.value?.archivedAt) return 'Portal archived';
  if (p.status === 'draft') return 'Portal not sent yet';
  const steps = p.stepsTotal ? `, ${p.stepsDone} of ${p.stepsTotal} steps done` : '';
  return `${p.projectName ?? 'No open project'}${steps}`;
});
</script>

<template>
  <div class="record">
    <p class="back"><router-link :to="back.to">{{ back.text }}</router-link></p>
    <header v-if="org" class="record-head">
      <div>
        <h1>{{ org.name }}</h1>
        <p class="record-sub">
          <span class="tag" :class="`tag-${category.replace('_', '-')}`">{{ CATEGORY_LABEL[category] }}</span>
          <span v-if="deal"> · Sales: {{ STAGE_LABEL[deal.stage] }}</span>
          <span v-if="portalLine"> · {{ portalLine }}</span>
          <span v-if="org.source"> · {{ org.source }}</span>
          <span v-if="org.origin"> · {{ ORIGIN_SHORT[org.origin] }}</span>
        </p>
      </div>
      <router-link v-if="hasPortal" class="button-link secondary" :to="{ name: 'admin-preview-client', query: { client: props.id } }">
        Preview as this client
      </router-link>
    </header>
    <h1 v-else-if="failed" class="sr-only">Record</h1>

    <nav v-if="hasPortal" class="record-tabs" aria-label="Parts of this record">
      <router-link :to="{ name: 'admin-contact', params: { id: props.id } }" :aria-current="!onPortal ? 'page' : undefined">Sales</router-link>
      <router-link :to="{ name: 'admin-client', params: { id: props.id } }" :aria-current="onPortal ? 'page' : undefined">Client portal</router-link>
    </nav>

    <router-view :key="String(route.name)" />
  </div>
</template>

<style scoped>
.record-head { display: flex; flex-wrap: wrap; gap: .75rem 1.5rem; align-items: flex-start; justify-content: space-between; }
.record-head h1 { margin-bottom: .25rem; }
.record-head .button-link { margin: .5rem 0 0; }
.record-tabs { display: flex; gap: .25rem; margin: 1.25rem 0 0; border-bottom: 1px solid var(--line); }
.record-tabs a {
  display: inline-flex; align-items: center; min-height: 44px; padding: 0 1.1rem; margin-bottom: -1px;
  color: var(--muted); font-weight: 700; text-decoration: none;
  border: 1px solid transparent; border-bottom: 0; border-radius: var(--radius-nav) var(--radius-nav) 0 0;
}
.record-tabs a:hover { color: var(--navy); background: var(--white); }
.record-tabs a[aria-current='page'] { color: var(--navy); background: var(--white); border-color: var(--line); border-bottom: 1px solid var(--white); }
</style>
