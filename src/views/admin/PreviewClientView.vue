<script setup lang="ts">
// Preview client view: Home and Getting started as one person of a client sees
// them, with that client's real data. Read only: nothing here can be pressed
// or changed, and nothing is logged as the client. Staff only (the API checks).
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { adminApi, explain, type ClientSummary } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { ClientPreview } from '../../contract';
import { copy, ownerDoing, PHASES, stateTone, stateWord, whereItHappens } from '../../copy/client';
import FilesPanel from '../../components/FilesPanel.vue';
import { adminFiles } from '../../lib/filesApi';
import { site } from '../../config/site';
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

// The client's own Files list, read only: the same panel the client sees, with the staff list behind it.
const previewFiles = computed(() => adminFiles(clientId.value));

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
    <div class="page-head">
      <div>
        <h1>Preview client view</h1>
        <p class="lead-line">See the portal as one person of a client sees it. Read only.</p>
      </div>
    </div>

    <form class="two-col" @submit.prevent>
      <div>
        <label for="pv-client">Client</label>
        <select id="pv-client" :value="clientId" @change="pick(($event.target as HTMLSelectElement).value)">
          <option value="">Choose a client</option>
          <option v-for="c in clients" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </div>
      <div v-if="preview && preview.people.length > 1">
        <label for="pv-person">See it as</label>
        <select id="pv-person" :value="preview.personId ?? ''" @change="pick(clientId, ($event.target as HTMLSelectElement).value)">
          <option v-for="p in preview.people" :key="p.id" :value="p.id">{{ p.name ?? p.email }}</option>
        </select>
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
        <router-link class="button-link" :to="{ name: 'admin-client', params: { id: clientId } }">Exit preview</router-link>
      </div>

      <p v-if="!preview.personId" class="note">This client has no one with portal access yet, so there is nothing to preview.</p>

      <template v-else-if="ov">
        <section class="panel" aria-labelledby="pv-home">
          <h2 id="pv-home">Home</h2>
          <p v-if="!project">Their project is still being set up. They see: "When there is something for you, it will show up here as one clear step."</p>
          <template v-else>
            <div class="next-step">
              <h2>{{ project.phase === 'closed' ? 'Your project' : 'Your next step' }}</h2>
              <template v-if="ov.nextStep">
                <p><strong>{{ ov.nextStep.title }}</strong></p>
                <p v-if="ov.nextStep.body">{{ ov.nextStep.body }}</p>
                <p v-if="ov.nextStep.type === 'external_link' && ov.nextStep.link" class="hint">{{ whereItHappens(ov.nextStep) }}</p>
              </template>
              <p v-else>{{ project.phase === 'closed' ? copy.wrappedUp : copy.nothingNeeded }}</p>
              <p v-if="project.phase === 'onboarding'" class="hint">{{ ov.stepsDone }} of {{ ov.stepsTotal }} onboarding steps done.</p>
            </div>
            <h3>Where we are</h3>
            <ol class="plain-list">
              <li v-for="(p, i) in PHASES" :key="p.key">{{ p.label }}: {{ phaseWord(i) }}</li>
            </ol>
            <div class="two-col">
              <div>
                <h3>Waiting on you</h3>
                <ul v-if="ov.waitingOnYou.length" class="plain-list"><li v-for="s in ov.waitingOnYou" :key="s.id">{{ s.title }}</li></ul>
                <p v-else>{{ ov.nextStep ? copy.nothingElse : 'Nothing right now.' }}</p>
              </div>
              <div>
                <h3>{{ copy.waitingOnApprover }}</h3>
                <ul v-if="ov.waitingOnOwner.length" class="plain-list"><li v-for="s in ov.waitingOnOwner" :key="s.id">{{ ownerDoing(s) }}</li></ul>
                <p v-else>Nothing right now.</p>
              </div>
            </div>
          </template>
        </section>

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

        <section class="panel" aria-labelledby="pv-files">
          <h2 id="pv-files">Files</h2>
          <FilesPanel :files="previewFiles" mode="client" :owner-name="site.ownerFirstName" preview-only />
        </section>
      </template>
    </template>
  </div>
</template>
