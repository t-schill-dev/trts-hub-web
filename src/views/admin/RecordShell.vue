<script setup lang="ts">
import PortalIcon from '../../components/PortalIcon.vue';
// One record per organization: a shared header and two tabs, Sales (the CRM
// record) and Client portal (people, steps, files). Each tab is the page it
// was before, under the same route name, so every existing link still lands
// in the right place. The header reads the CRM record; the tabs call
// refreshRecord() after they change something the header shows.
import { computed, provide, ref, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { adminApi } from '../../lib/adminApi';
import type { CrmRecord } from '../../contract';
import { CATEGORY_LABEL, ORIGIN_SHORT, STAGE_LABEL, categoryOf } from '../../lib/crm';

const props = defineProps<{ id: string }>();
const route = useRoute();
const record = ref<CrmRecord | null>(null);
const failed = ref(false);

async function load() {
  try {
    record.value = await adminApi.crmRecord(props.id);
    failed.value = false;
  } catch {
    // The tab below still loads and explains its own problem.
    failed.value = true;
  }
}
watch(() => props.id, load, { immediate: true });
provide('refreshRecord', load);
/** The client page reports its status here, so the subtitle carries it instead of a line of its own. */
const portalStatus = ref<{ label: string; tone: string } | null>(null);
provide<Ref<{ label: string; tone: string } | null>>('portalStatus', portalStatus);

const org = computed(() => record.value?.organization ?? null);
const portal = computed(() => record.value?.portal ?? null);
const category = computed(() => (record.value ? categoryOf(record.value.organization.lifecycle, record.value.deals[0]?.stage ?? null) : 'lead'));
const deal = computed(() => record.value?.deals[0] ?? null);
const onPortal = computed(() => route.name === 'admin-client');
/** Leads have no portal yet; the tab appears once they are invited. */
// Every organization has a client page, leads included, so it is not a
// signal. A portal exists once the record has one or the lead was invited.
const hasPortal = computed(() => !!portal.value || (!!org.value && org.value.lifecycle !== 'lead') || onPortal.value);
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
    <p class="back"><router-link :to="back.to"><PortalIcon name="arrowLeft" />{{ back.text }}</router-link></p>
    <header v-if="org" class="record-head">
      <div>
        <h1>{{ org.name }}</h1>
        <p class="record-sub">
          <span class="tag" :class="`tag-${category.replace('_', '-')}`">{{ CATEGORY_LABEL[category] }}</span>
          <span v-if="deal"> · Sales: {{ STAGE_LABEL[deal.stage] }}</span>
          <span v-if="portalLine"> · {{ portalLine }}</span>
          <span v-if="onPortal && portalStatus"> · <span class="badge" :class="`stage-${portalStatus.tone}`">{{ portalStatus.label }}</span></span>
          <span v-if="org.source"> · {{ org.source }}</span>
          <span v-if="org.origin"> · {{ ORIGIN_SHORT[org.origin] }}</span>
        </p>
      </div>
      <router-link v-if="hasPortal && !onPortal" class="button-link secondary" :to="{ name: 'admin-preview-client', query: { client: props.id } }" title="See the portal exactly as this client sees it. Nothing is changed.">
        <PortalIcon name="eye" />Preview as client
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
