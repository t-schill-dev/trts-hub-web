<script setup lang="ts">
import '../preview/preview.css';
// "What the client sees now" on a contact record: the client's own Home and
// Getting started, read live from the same steps and phase as their portal
// (the Preview client view's data). Nothing is copied: change a step on the
// client page and this panel shows it on the next load. Read only.
import { computed, onMounted, ref } from 'vue';
import { adminApi } from '../lib/adminApi';
import type { ClientPreview } from '../contract';
import { PHASES, stateTone, stateWord } from '../copy/client';
import { site } from '../config/site';

/** stepsDone and stepsTotal come with the contact record, so progress still shows if the client's view cannot load. */
const props = defineProps<{ organizationId: string; stepsDone?: number; stepsTotal?: number }>();
const preview = ref<ClientPreview | null>(null);
const failed = ref(false);

onMounted(async () => {
  try {
    preview.value = await adminApi.clientPreview(props.organizationId);
  } catch {
    failed.value = true;
  }
});

const ov = computed(() => preview.value?.overview ?? null);
const project = computed(() => ov.value?.project ?? null);
const steps = computed(() => preview.value?.steps?.steps ?? []);
const viewer = computed(() => preview.value?.people.find((p) => p.id === preview.value?.personId) ?? null);
const phaseIndex = computed(() => PHASES.findIndex((p) => p.key === project.value?.phase));
const phaseWord = (i: number) =>
  project.value?.phase === 'closed' || i < phaseIndex.value ? 'Done' : i === phaseIndex.value ? 'Now' : 'Later';
/** The step on the client's Home card: their own next step, or the approver's when they have none. */
const shown = computed(() => ov.value?.nextStep ?? ov.value?.approverStep ?? null);
const shownStep = computed(() => steps.value.find((s) => s.id === shown.value?.id) ?? null);
const ownerTurn = computed(() => ov.value?.waitingOnOwner ?? []);
const ball = computed(() => {
  if (!ov.value || !project.value) return '';
  if (ov.value.nextStep || ov.value.waitingOnYou.length) return 'Waiting on the client';
  if (ov.value.approverStep || ov.value.waitingOnApprover.length) return 'Waiting on their approver';
  if (ownerTurn.value.length) return 'Waiting on you';
  return 'Nothing open';
});
</script>

<template>
  <section class="client-mirror" aria-labelledby="mirror-heading">
    <p id="mirror-heading" class="hint">
      <strong>What the client sees now:</strong>
      <template v-if="failed"> We could not load the client's view. Open the preview to try again.<template v-if="stepsTotal"> Onboarding: {{ stepsDone }} of {{ stepsTotal }} steps done.</template></template>
      <template v-else-if="!preview"> Loading…</template>
      <template v-else-if="!preview.personId"> Not invited yet. Invite someone under People and settings.</template>
      <template v-else-if="!project"> Their project is still being set up. Their Home says something will show up here as one clear step.</template>
      <template v-else> {{ ball }}<template v-if="shown">. Next step: {{ shown.title }}</template>.</template>
    </p>
    <details v-if="ov && project && preview?.personId" class="mirror-steps">
      <summary>Show the client's view in detail</summary>
      <ol class="stage-steps" aria-label="Project phases, as the client sees them">
        <li v-for="(p, i) in PHASES" :key="p.key" :aria-current="i === phaseIndex && project.phase !== 'closed' ? 'step' : undefined">
          {{ p.label }} <span class="row-sub">{{ phaseWord(i) }}</span>
        </li>
      </ol>
      <dl class="facts-list two-col">
        <div>
          <dt>{{ ov.nextStep ? 'Their next step' : ov.approverStep ? 'Their approver\'s next step' : 'Next step' }}</dt>
          <dd>
            <template v-if="shown">
              {{ shown.title }}
              <span v-if="shownStep" class="tag" :class="`tag-${stateTone(shownStep.state)}`">{{ stateWord(shownStep) }}</span>
            </template>
            <template v-else>Nothing waiting on them</template>
          </dd>
        </div>
        <div><dt>Who has the ball</dt><dd>{{ ball }}</dd></div>
        <div v-if="project.phase === 'onboarding'"><dt>Onboarding</dt><dd>{{ ov.stepsDone }} of {{ ov.stepsTotal }} steps done</dd></div>
        <div v-if="ownerTurn.length" class="wide">
          <dt>Waiting on you</dt>
          <dd>{{ ownerTurn.map((s) => s.title).join(', ') }}</dd>
        </div>
      </dl>
      <template v-if="steps.length">
        <h4>All {{ steps.length }} steps, in the client's words</h4>
        <ul class="row-list">
          <li v-for="s in steps" :key="s.id">
            <span class="row-main"><strong>{{ s.title }}</strong></span>
            <span class="tag" :class="`tag-${stateTone(s.state)}`">{{ stateWord(s) }}</span>
          </li>
        </ul>
      </template>
      <p class="hint">Seen as {{ viewer?.name ?? viewer?.email }}. Status words are the ones the client reads ("Waiting on {{ site.ownerFirstName }}" means you).</p>
    </details>
  </section>
</template>

<style scoped>
.client-mirror { margin: 1rem 0 0; }
.client-mirror .facts-list { margin-top: 1rem; }
.mirror-steps { margin-top: .75rem; }
.mirror-steps summary { cursor: pointer; font-weight: 700; }
</style>
