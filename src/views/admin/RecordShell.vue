<script setup lang="ts">
import PortalIcon from '../../components/PortalIcon.vue';
import SectionBar from '../../components/SectionBar.vue';
import BaseBreadcrumb from '../../ui/BaseBreadcrumb.vue';
import FavoriteStar from '../../components/FavoriteStar.vue';
import BaseTooltip from '../../ui/BaseTooltip.vue';
import PortalInviteStatus from '../../components/PortalInviteStatus.vue';
import { useSession } from '../../stores/session';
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
const session = useSession();
/** Bumped after an invitation is sent from the top of the page, so the open tab shows the new status too. */
const tabKey = ref(0);
function invitesChanged() {
  tabKey.value++;
}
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
const onPortal = computed(() => route.name === 'organization-project');
/** Leads have no portal yet; the tab appears once they are invited. */
// Every organization has a client page, leads included, so it is not a
// signal. A portal exists once the record has one or the lead was invited.
const hasPortal = computed(() => !!portal.value || (!!org.value && org.value.lifecycle !== 'lead') || onPortal.value);
/** The Project tab shows for a client, or for anyone with a project. An onboarding project counts, so an invited lead has one. */
const hasProject = computed(() => org.value?.lifecycle === 'client' || !!portal.value || onPortal.value);
/** Every organization, leads and clients alike, comes from the one Organizations list. */
const crumbs = computed(() => [
  { label: 'Organizations', to: { name: 'organizations' } },
  { label: org.value?.name ?? 'Record' },
]);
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
    <BaseBreadcrumb :items="crumbs" />
    <header v-if="org" class="record-head">
      <div>
        <h1>{{ org.name }} <FavoriteStar v-if="hasPortal" :organization-id="props.id" :name="org.name" /></h1>
        <p class="record-sub">
          <span class="tag" :class="`tag-${category.replace('_', '-')}`">{{ CATEGORY_LABEL[category] }}</span>
          <span v-if="deal"> · Stage: {{ STAGE_LABEL[deal.stage] }}</span>
          <span v-if="portalLine"> · {{ portalLine }}</span>
          <span v-if="onPortal && portalStatus"> · <span class="badge" :class="`stage-${portalStatus.tone}`">{{ portalStatus.label }}</span></span>
          <span v-if="org.source"> · {{ org.source }}</span>
          <span v-if="org.origin"> · {{ ORIGIN_SHORT[org.origin] }}</span>
        </p>
      </div>
      <div v-if="hasPortal && !onPortal" class="record-actions">
        <BaseTooltip text="Preview as client">
          <router-link class="button-link secondary icon-only" :to="{ name: 'admin-preview-client', query: { client: props.id } }">
            <PortalIcon name="eye" /><span class="sr-only">Preview as client</span>
          </router-link>
        </BaseTooltip>
      </div>
    </header>
    <h1 v-else-if="failed" class="sr-only">Record</h1>
    <PortalInviteStatus v-if="record" :record="record" :can-edit="session.isOwner" @changed="invitesChanged(); load()" />

    <SectionBar v-if="hasProject" label="Parts of this record" :current="onPortal ? 'project' : 'contact'" :items="[
      { key: 'contact', label: 'Contact', to: { name: 'organization', params: { id: props.id } } },
      { key: 'project', label: 'Project', to: { name: 'organization-project', params: { id: props.id } } },
    ]" />

    <router-view :key="`${String(route.name)}-${tabKey}`" />
  </div>
</template>

<style scoped>
.record-head { margin-bottom: 1.5rem; display: flex; flex-wrap: wrap; gap: .75rem 1.5rem; align-items: flex-start; justify-content: space-between; }
.record-head h1 { margin-bottom: .25rem; }
.record-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .75rem; margin-top: .5rem; }
.record-actions .button-link, .record-actions :deep(button) { margin: 0; }
</style>
