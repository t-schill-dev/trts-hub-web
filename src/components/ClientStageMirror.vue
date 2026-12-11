<script setup lang="ts">
import '../preview/preview.css';
// "What the client sees now" on a client record: a slim progress bar (steps done, phase, who has the ball) that opens
// into the client's own view in detail: the phase path with green checkmarks, then every step. Read live from the same
// steps and phase as their portal (the Preview client view's data). Nothing is copied: change a step on the client page
// and this panel shows it on the next load. Read only.
import { computed, onMounted, ref } from 'vue';
import {
  CollapsibleContent, CollapsibleRoot, CollapsibleTrigger,
  StepperDescription, StepperIndicator, StepperItem, StepperRoot, StepperSeparator, StepperTitle,
} from 'reka-ui';
import { adminApi } from '../lib/adminApi';
import type { ClientPreview } from '../contract';
import { PHASES, stateTone, stateWord } from '../copy/client';
import { site } from '../config/site';
import PortalIcon from './PortalIcon.vue';
import BaseProgress from '../ui/BaseProgress.vue';

/** stepsDone and stepsTotal come with the contact record, so progress still shows if the client's view cannot load. */
const props = defineProps<{ organizationId: string; stepsDone?: number; stepsTotal?: number }>();
const preview = ref<ClientPreview | null>(null);
const failed = ref(false);
const open = ref(false);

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
const closed = computed(() => project.value?.phase === 'closed');
/** Reka counts steps from 1; the phase after the last one means every phase is done. */
const stepperValue = computed(() => (closed.value ? PHASES.length + 1 : phaseIndex.value + 1));
const phaseWord = (i: number) => (closed.value || i < phaseIndex.value ? 'Done' : i === phaseIndex.value ? 'Now' : 'Later');
const isDone = (s: { state: string }) => s.state === 'done' || s.state === 'skipped';
const doneCount = computed(() => (steps.value.length ? steps.value.filter(isDone).length : (props.stepsDone ?? 0)));
const totalCount = computed(() => (steps.value.length ? steps.value.length : (props.stepsTotal ?? 0)));
/** The step on the client's Home card: their own next step, or the approver's when they have none. */
const shown = computed(() => ov.value?.nextStep ?? ov.value?.approverStep ?? null);
const shownStep = computed(() => steps.value.find((s) => s.id === shown.value?.id) ?? null);
const ownerTurn = computed(() => ov.value?.waitingOnOwner ?? []);
const ball = computed(() => {
  if (!ov.value || !project.value) return { text: '', tone: 'later' };
  if (ov.value.nextStep || ov.value.waitingOnYou.length) return { text: 'Waiting on the client', tone: 'waiting' };
  if (ov.value.approverStep || ov.value.waitingOnApprover.length) return { text: 'Waiting on their approver', tone: 'waiting' };
  if (ownerTurn.value.length) return { text: 'Waiting on you', tone: 'working' };
  return { text: 'Nothing open', tone: 'later' };
});
const ready = computed(() => !!(ov.value && project.value && preview.value?.personId));
</script>

<template>
  <section class="client-mirror" aria-labelledby="mirror-heading">
    <h3 id="mirror-heading" class="sr-only">What the client sees now</h3>
    <p v-if="failed" class="hint">We could not load the client's view. Open the preview to try again.<template v-if="stepsTotal"> Onboarding: {{ stepsDone }} of {{ stepsTotal }} steps done.</template></p>
    <p v-else-if="!preview" class="hint">Loading the client's view…</p>
    <p v-else-if="!preview.personId" class="hint">Not invited yet. Invite someone under People and settings.</p>
    <p v-else-if="!project" class="hint">Their project is still being set up. Their Home says something will show up here as one clear step.</p>

    <CollapsibleRoot v-else-if="ready && project && ov" v-model:open="open" class="tracker">
      <CollapsibleTrigger class="tracker-bar" :class="{ 'is-open': open }">
        <span class="tracker-main">
          <span class="tracker-count"><strong>{{ doneCount }} of {{ totalCount }}</strong> steps done</span>
          <BaseProgress class="tracker-progress" :value="totalCount ? doneCount / totalCount : 0" label="Steps done" />
        </span>
        <span class="tracker-meta">
          <span class="tag tag-working">{{ PHASES[phaseIndex]?.label ?? 'Project' }}</span>
          <span class="tag" :class="`tag-${ball.tone}`">{{ ball.text }}</span>
        </span>
        <span class="tracker-hint"><span class="tracker-hint-text">{{ open ? 'Hide' : 'Details' }}</span><PortalIcon class="tracker-chevron" name="chevron" /></span>
      </CollapsibleTrigger>

      <CollapsibleContent class="tracker-body">
        <StepperRoot class="phase-path" :model-value="stepperValue" aria-label="Project phases, as the client sees them">
          <StepperItem v-for="(p, i) in PHASES" :key="p.key" :step="i + 1" class="phase">
            <StepperIndicator class="phase-dot"><PortalIcon v-if="phaseWord(i) === 'Done'" name="check" /><span v-else class="dot-empty" /></StepperIndicator>
            <span class="phase-text">
              <StepperTitle as="span" class="phase-name">{{ p.label }}</StepperTitle>
              <StepperDescription as="span" class="phase-word">{{ phaseWord(i) }}</StepperDescription>
            </span>
            <StepperSeparator v-if="i < PHASES.length - 1" class="phase-rail" />
          </StepperItem>
        </StepperRoot>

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
          <div><dt>Who has the ball</dt><dd>{{ ball.text }}</dd></div>
          <div v-if="ownerTurn.length" class="wide">
            <dt>Waiting on you</dt>
            <dd>{{ ownerTurn.map((s) => s.title).join(', ') }}</dd>
          </div>
        </dl>

        <template v-if="steps.length">
          <h4>All {{ steps.length }} steps, in the client's words</h4>
          <ul class="step-checks">
            <li v-for="s in steps" :key="s.id" :class="{ done: isDone(s) }">
              <span class="step-mark" aria-hidden="true"><PortalIcon v-if="isDone(s)" name="check" /></span>
              <strong class="step-title">{{ s.title }}</strong>
              <span class="tag" :class="`tag-${stateTone(s.state)}`">{{ stateWord(s) }}</span>
            </li>
          </ul>
        </template>
        <p class="hint">Seen as {{ viewer?.name ?? viewer?.email }}. Status words are the ones the client reads ("Waiting on {{ site.ownerFirstName }}" means you).</p>
      </CollapsibleContent>
    </CollapsibleRoot>
  </section>
</template>

<style scoped>
.client-mirror { margin: 1rem 0 0; }
.tracker { background: var(--white); border: 1px solid var(--line); border-radius: var(--radius-card); overflow: hidden; }

/* The slim bar is one button: steps done with its bar, phase and who has the ball, then Details. */
.tracker-bar {
  all: unset; box-sizing: border-box; width: 100%; min-height: 56px; padding: .5rem 1.25rem; cursor: pointer;
  display: flex; align-items: center; flex-wrap: wrap; gap: .5rem 1.5rem; color: var(--navy);
}
.tracker-bar:hover:not(:disabled) { background: var(--sea-soft); color: var(--navy); }
.tracker-bar:focus-visible { outline: 3px solid var(--navy); outline-offset: -3px; }
.tracker-main { display: flex; align-items: center; gap: .875rem; flex: 1 1 14rem; min-width: 0; }
.tracker-count { white-space: nowrap; }
.tracker-progress { margin: 0; flex: 1 1 6rem; max-width: 14rem; }
.tracker-meta { display: flex; flex-wrap: wrap; gap: .375rem; }
.tracker-hint { display: inline-flex; align-items: center; gap: .25rem; margin-left: auto; font-size: var(--text-caption); font-weight: 700; }
.tracker-chevron { transition: transform var(--motion-fast, .15s) var(--ease-out, ease-out); }
.tracker-bar.is-open .tracker-chevron { transform: rotate(180deg); }
.tracker-bar.is-open { border-bottom: 1px solid var(--row-line); }

.tracker-body { padding: 1.25rem; }
.tracker-body[data-state='open'] { animation: tracker-open var(--motion-base, .2s) var(--ease-out, ease-out); }
@keyframes tracker-open { from { opacity: 0; transform: translateY(-4px); } }

/* Phase path: a green check on finished phases, a filled navy dot on the current one, a grey ring on later ones. */
.phase-path { display: flex; align-items: center; gap: .75rem; margin: 0 0 1.25rem; }
.phase { display: flex; align-items: center; gap: .625rem; flex: 1 1 0; min-width: 0; }
.phase:last-child { flex: 0 0 auto; }
.phase-dot {
  flex: none; display: inline-grid; place-content: center; width: 2rem; height: 2rem; border-radius: 50%;
  border: 2px solid var(--pebble); background: var(--white); color: var(--white);
}
.phase-dot :deep(.icon) { width: 1.1rem; height: 1.1rem; stroke-width: 3; }
.phase[data-state='completed'] .phase-dot { background: var(--done-fg); border-color: var(--done-fg); }
.phase[data-state='active'] .phase-dot { border-color: var(--navy); background: var(--navy); box-shadow: inset 0 0 0 5px var(--white); }
.phase-text { display: flex; flex-direction: column; min-width: 0; line-height: 1.25; }
.phase-name { font-weight: 700; }
.phase-word { font-size: var(--text-caption); color: var(--muted); }
.phase[data-state='completed'] .phase-word { color: var(--done-fg); font-weight: 700; }
.phase[data-state='active'] .phase-word { color: var(--navy); font-weight: 700; }
.phase-rail { flex: 1 1 1.5rem; height: 2px; min-width: 1rem; background: var(--pebble); border-radius: 2px; }
.phase[data-state='completed'] .phase-rail { background: var(--done-fg); }

/* Every step: a green check when done, an empty ring when not. The word beside it says the same in text. */
.step-checks { list-style: none; margin: .5rem 0 0; padding: 0; }
.step-checks li { display: flex; align-items: center; gap: .75rem; padding: .5rem 0; border-bottom: 1px solid var(--row-line); }
.step-checks li:last-child { border-bottom: 0; }
.step-mark { flex: none; display: inline-grid; place-content: center; width: 1.5rem; height: 1.5rem; border-radius: 50%; border: 2px solid var(--pebble); color: var(--white); }
.step-mark :deep(.icon) { width: 1rem; height: 1rem; stroke-width: 3; }
.step-checks li.done .step-mark { background: var(--done-fg); border-color: var(--done-fg); }
.step-title { flex: 1; min-width: 0; font-weight: 400; }
.step-checks li.done .step-title { color: var(--muted); }
.tracker-body h4 { margin: 1.25rem 0 0; }
.tracker-body .facts-list { margin-top: 0; }

@media (max-width: 639px) {
  .tracker-bar { min-height: 64px; padding: .75rem 1rem; }
  .tracker-main { flex-basis: 100%; }
  .tracker-hint-text { display: none; }
  .phase-path { flex-direction: column; align-items: stretch; gap: .25rem; }
  .phase, .phase:last-child { flex: none; }
  .phase-rail { display: none; }
  .tracker-body { padding: 1rem; }
}
@media (prefers-reduced-motion: reduce) { .tracker-body[data-state='open'] { animation: none; } .tracker-chevron { transition: none; } }
</style>
