<script setup lang="ts">
import '../preview/preview.css';
// The client's stages on a client record, as a vertical path: a slim summary (steps done, who has the ball), then
// Onboarding, Project and Wrap-up. Each stage opens in place, so every step and part of the work can be reached from
// here, finished ones included. The caller supplies each stage's content in a slot named by the phase key. The phase
// comes from the project itself; the client's own view (the preview data) only adds "who has the ball".
import { computed, onMounted, ref } from 'vue';
import { adminApi } from '../lib/adminApi';
import type { ClientPreview } from '../contract';
import { PHASES } from '../copy/client';
import PortalIcon from './PortalIcon.vue';
import BaseProgress from '../ui/BaseProgress.vue';

type PhaseKey = (typeof PHASES)[number]['key'];
const props = defineProps<{ organizationId: string; phase: PhaseKey; stepsDone: number; stepsTotal: number; partsDone?: number; partsTotal?: number; focusStage?: PhaseKey | null }>();
const preview = ref<ClientPreview | null>(null);
const failed = ref(false);
/** The stage shown below the timeline: the one the work is in, or the one a notification points at. Click another to see it. */
const shownStage = ref<PhaseKey>(props.focusStage ?? props.phase);

onMounted(async () => {
  try {
    preview.value = await adminApi.clientPreview(props.organizationId);
  } catch {
    failed.value = true;
  }
});

const ov = computed(() => preview.value?.overview ?? null);
const phaseIndex = computed(() => PHASES.findIndex((p) => p.key === props.phase));
const closed = computed(() => props.phase === 'closed');
const phaseWord = (i: number) => (closed.value ? (i === PHASES.length - 1 ? 'Closed' : 'Done') : i < phaseIndex.value ? 'Done' : i === phaseIndex.value ? 'Now' : 'Later');
const stateOf = (i: number) => (closed.value || i < phaseIndex.value ? 'completed' : i === phaseIndex.value ? 'active' : 'later');
/** The summary follows the phase: onboarding counts steps, the project counts deliverables, wrap-up says it is over. */
const progress = computed(() => {
  if (props.phase === 'onboarding') return { done: props.stepsDone, total: props.stepsTotal, words: 'steps done' };
  if (props.phase === 'project') return { done: props.partsDone ?? 0, total: props.partsTotal ?? 0, words: 'deliverables approved' };
  return null;
});
const ball = computed(() => {
  if (!ov.value) return null;
  if (ov.value.nextStep || ov.value.waitingOnYou.length) return { text: 'Waiting on the client', tone: 'waiting' };
  if (ov.value.approverStep || ov.value.waitingOnApprover.length) return { text: 'Waiting on their approver', tone: 'waiting' };
  if (ov.value.waitingOnOwner.length) return { text: 'Waiting on you', tone: 'working' };
  return { text: 'Nothing open', tone: 'later' };
});
</script>

<template>
  <section class="client-mirror" aria-labelledby="mirror-heading">
    <h2 id="mirror-heading" class="sr-only">Stages</h2>
    <p v-if="preview && !preview.personId" class="hint">Not invited yet. Invite someone on the People tab.</p>
    <div class="tracker">
      <ol class="timeline-h" aria-label="Project stages. Choose one to see it below.">
        <li v-for="(p, i) in PHASES" :key="p.key" class="tl" :data-state="stateOf(i)" :class="{ 'is-shown': shownStage === p.key }">
          <button type="button" class="tl-btn" :aria-pressed="shownStage === p.key" :aria-controls="`stage-body-${p.key}`" :aria-current="stateOf(i) === 'active' ? 'step' : undefined" @click="shownStage = p.key">
            <span class="tl-dot"><PortalIcon v-if="stateOf(i) === 'completed'" name="check" /><span v-else class="dot-empty" /></span>
            <span class="tl-name">{{ p.label }}</span>
            <span class="tl-word">{{ phaseWord(i) }}</span>
          </button>
        </li>
      </ol>
      <div class="tracker-bar">
        <span class="tracker-main">
          <template v-if="progress">
            <span class="tracker-count"><strong>{{ progress.done }} of {{ progress.total }}</strong> {{ progress.words }}</span>
            <BaseProgress class="tracker-progress" :value="progress.total ? progress.done / progress.total : 0" :label="progress.words" />
          </template>
          <span v-else class="tracker-count"><strong>Project closed</strong></span>
        </span>
        <span v-if="ball" class="tracker-meta"><span class="tag" :class="`tag-${ball.tone}`">{{ ball.text }}</span></span>
      </div>
      <div :id="`stage-body-${shownStage}`" class="stage-body" role="region" :aria-label="PHASES.find((p) => p.key === shownStage)?.label">
        <slot :name="shownStage" />
      </div>
    </div>
    <p v-if="failed" class="hint">We could not load the client's own view, so "who has the ball" is not shown.</p>
  </section>
</template>

<style scoped>
.client-mirror { margin: 1rem 0; }
.tracker { background: var(--white); border: 1px solid var(--line); border-radius: var(--radius-card); overflow: hidden; }
/* Horizontal timeline: where the project is, at a glance. */
.timeline-h { list-style: none; margin: 0; padding: 1rem 1.25rem .75rem; display: flex; border-bottom: 1px solid var(--row-line); }
.tl { position: relative; flex: 1 1 0; min-width: 0; }
.tl-btn { all: unset; box-sizing: border-box; width: 100%; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: .125rem; text-align: center; padding: .25rem; border-radius: var(--radius-card); }
.tl-btn { transition: transform var(--motion-fast, .15s) var(--ease-out, ease-out); }
/* The global button:hover paints a navy box; the lift is the only hover effect here. */
button.tl-btn:hover:not(:disabled) { background: none; color: inherit; transform: translateY(-3px); }
.tl-btn:focus-visible { outline: 3px solid var(--navy); outline-offset: 2px; }
.tl.is-shown .tl-name { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 4px; }
.tl:not(:last-child)::after { content: ''; position: absolute; top: 1.25rem; left: calc(50% + 1.5rem); right: calc(-50% + 1.5rem); height: 2px; background: var(--pebble); }
.tl[data-state='completed']:not(:last-child)::after { background: var(--done-fg); }
.tl-dot { display: inline-grid; place-content: center; width: 2rem; height: 2rem; border-radius: 50%; border: 2px solid var(--pebble); background: var(--white); color: var(--white); }
.tl-dot :deep(.icon) { width: 1.1rem; height: 1.1rem; stroke-width: 3; }
.tl[data-state='completed'] .tl-dot { background: var(--done-fg); border-color: var(--done-fg); }
.tl[data-state='active'] .tl-dot { border-color: var(--navy); background: var(--navy); box-shadow: inset 0 0 0 5px var(--white); }
.tl-name { font-weight: 700; color: var(--navy); }
.tl-word { font-size: var(--text-caption); color: var(--muted); }
.tl[data-state='completed'] .tl-word { color: var(--done-fg); font-weight: 700; }
.tl[data-state='active'] .tl-word { color: var(--navy); font-weight: 700; }
.tracker-bar { box-sizing: border-box; min-height: 56px; padding: .5rem 1.25rem; display: flex; align-items: center; flex-wrap: wrap; gap: .5rem 1.5rem; color: var(--navy); border-bottom: 1px solid var(--row-line); }
.tracker-main { display: flex; align-items: center; gap: .875rem; flex: 1 1 14rem; min-width: 0; }
.tracker-count { white-space: nowrap; }
.tracker-progress { margin: 0; flex: 1 1 6rem; max-width: 14rem; }
.tracker-meta { display: flex; flex-wrap: wrap; gap: .375rem; }

.stage-body { padding: 1.25rem; border-top: 1px solid var(--row-line); }

@media (prefers-reduced-motion: reduce) { .tl-btn { transition: none; } .tl-btn:hover:not(:disabled) { transform: none; } }
@media (max-width: 639px) {
  .tracker-bar { padding-left: 1rem; padding-right: 1rem; }
  .timeline-h { padding-left: .5rem; padding-right: .5rem; }
  .stage-body { padding: 1rem; }
}
</style>
