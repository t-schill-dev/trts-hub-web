<script setup lang="ts">
import PortalIcon from '../../components/PortalIcon.vue';
import BaseSelect from '../../ui/BaseSelect.vue';
import BaseBreadcrumb from '../../ui/BaseBreadcrumb.vue';
// Preview client view: Home and Getting started as one person of a client sees
// them, with that client's real data. Read only: nothing here can be pressed
// or changed, and nothing is logged as the client. Staff only (the API checks).
import { computed, onMounted, onUnmounted, provide, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { adminApi, explain, type ClientSummary } from '../../lib/adminApi';
import HomeView from '../HomeView.vue';
import FilesView from '../client/FilesView.vue';
import { useOverview } from '../../stores/overview';
import { adminFiles, type FilesApi } from '../../lib/filesApi';
import { FILES_SOURCE } from '../../lib/previewMode';
import { ApiError } from '../../lib/api';
import type { ClientPreview } from '../../contract';
import { PHASES, stateTone, stateWord, whereItHappens } from '../../copy/client';
import '../../preview/preview.css';

const route = useRoute();
const router = useRouter();
const clients = ref<ClientSummary[]>([]);
const preview = ref<ClientPreview | null>(null);
const problem = ref('');
const loading = ref(false);

const clientId = computed(() => (typeof route.query.client === 'string' ? route.query.client : ''));
const personId = computed(() => (typeof route.query.person === 'string' ? route.query.person : undefined));

async function loadPreview() {
  preview.value = null;
  problem.value = '';
  if (!clientId.value) return;
  loading.value = true;
  try {
    preview.value = await adminApi.clientPreview(clientId.value, personId.value);
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load the preview. Please reload.';
  } finally {
    loading.value = false;
  }
}
onMounted(async () => {
  adminApi.listClients().then((r) => (clients.value = r.filter((x) => !x.archivedAt))).catch(() => undefined);
  await loadPreview();
});
watch([clientId, personId], loadPreview);

const pick = (client: string, person?: string) =>
  router.replace({ name: 'admin-preview-client', query: { client: client || undefined, person } });

// The client's real Home and Files screens, fed with this client's data and made read only:
// the wrapper is inert (no clicks, no keyboard), the Home data is frozen in the store, and the
// Files list comes from staff, with no upload and no download.
const overview = useOverview();
const readOnlyFiles: FilesApi = {
  list: () => adminFiles(clientId.value).list(),
  overview: () => adminFiles(clientId.value).overview!(),
  upload: async () => {},
  downloadUrl: async () => {
    throw new Error('preview');
  },
};
provide(FILES_SOURCE, readOnlyFiles);
watch(
  () => preview.value?.overview ?? null,
  (data) => {
    if (data) {
      overview.failed = false;
      overview.data = data;
      overview.frozen = true;
    } else {
      overview.clear();
    }
  },
  { immediate: true },
);
onUnmounted(() => overview.clear());

const ov = computed(() => preview.value?.overview ?? null);
const project = computed(() => ov.value?.project ?? null);
const steps = computed(() => preview.value?.steps?.steps ?? []);
const viewer = computed(() => preview.value?.people.find((p) => p.id === preview.value?.personId) ?? null);
const phaseIndex = computed(() => PHASES.findIndex((p) => p.key === project.value?.phase));
const phaseWord = (i: number) =>
  project.value?.phase === 'closed' || i < phaseIndex.value ? 'Done' : i === phaseIndex.value ? 'Now' : 'Later';
</script>

<template>
  <div class="record">
    <BaseBreadcrumb v-if="clientId" :items="[{ label: 'Clients', to: { name: 'admin' } }, { label: clients.find((c) => c.id === clientId)?.name ?? 'Client', to: { name: 'organization-project', params: { id: clientId } } }, { label: 'Preview as client' }]" />
    <div class="page-head">
      <div>
        <h1>Preview client view</h1>
        <p class="lead-line">See the portal as one person of a client sees it. Read only.</p>
      </div>
    </div>

    <form class="two-col" @submit.prevent>
      <div>
        <label for="pv-client">Client</label>
        <BaseSelect id="pv-client" :value="clientId" @change="pick(($event.target as HTMLSelectElement).value)">
          <option value="">Choose a client</option>
          <option v-for="c in clients" :key="c.id" :value="c.id">{{ c.name }}</option>
        </BaseSelect>
      </div>
      <div v-if="preview && preview.people.length > 1">
        <label for="pv-person">See it as</label>
        <BaseSelect id="pv-person" :value="preview.personId ?? ''" @change="pick(clientId, ($event.target as HTMLSelectElement).value)">
          <option v-for="p in preview.people" :key="p.id" :value="p.id">{{ p.name ?? p.email }}</option>
        </BaseSelect>
      </div>
    </form>

    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-if="loading" role="status">Loading…</p>
    <p v-if="!clientId" class="note">Choose a client to see their Home and Getting started pages.</p>

    <template v-if="preview && !loading">
      <div class="client-banner" role="note">
        <span>
          <strong>Previewing as {{ viewer?.name ?? viewer?.email ?? 'this client' }}</strong> at {{ preview.organizationName }}.
          This is what they see. Buttons are turned off here.
        </span>
        <router-link class="button-link" :to="{ name: 'organization-project', params: { id: clientId } }"><PortalIcon name="close" />Exit preview</router-link>
      </div>

      <p v-if="!preview.personId" class="note">This client has no one with portal access yet, so there is nothing to preview.</p>

      <template v-else-if="ov">
        <div class="client-preview" inert>
          <HomeView />
          <FilesView />
        </div>

        <section class="panel" aria-labelledby="pv-steps">
          <h2 id="pv-steps">Getting started</h2>
          <p v-if="!steps.length">No steps yet.</p>
          <ul v-else class="row-list">
            <li v-for="s in steps" :key="s.id">
              <span class="row-main">
                <strong>{{ s.title }}</strong>
                <span v-if="s.body" class="row-sub">{{ s.body }}</span>
              </span>
              <span class="tag" :class="`tag-${stateTone(s.state)}`">{{ stateWord(s) }}</span>
            </li>
          </ul>
        </section>

      </template>
    </template>
  </div>
</template>
