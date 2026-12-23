<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
// "Where we are" on the client's Home: the three stages as an ordered list, the stage you are in said in words,
// an optional expected window for each stage (set by the team), a calm "Right now / Next" line, and the
// choice to get an email when the stage changes (off unless you choose it). Nothing here relies on colour
// alone, and no wording hurries anyone.
import { computed, onMounted, ref } from 'vue';
import PortalIcon from './PortalIcon.vue';
import { clientApi } from '../lib/clientApi';
import { PHASES } from '../copy/client';

const props = defineProps<{ phase: string }>();

type Win = { phase: string; text: string; movedFrom: string | null };
const windows = ref<Win[]>([]);
type Choice = 'off' | 'act' | 'every';
const choice = ref<Choice | null>(null);
const saved = ref('');
const problem = ref('');

onMounted(async () => {
  try {
    windows.value = (await clientApi.stagePlan()).windows;
  } catch {
    windows.value = [];
  }
  try {
    choice.value = (await clientApi.stageEmail()).choice;
  } catch {
    choice.value = null; // the choice is optional on this page
  }
});

const closed = computed(() => props.phase === 'closed');
const phaseIndex = computed(() => PHASES.findIndex((p) => p.key === props.phase));
const phaseWord = (i: number) => (closed.value || i < phaseIndex.value ? 'Done' : i === phaseIndex.value ? 'Now' : 'Later');
const windowOf = (key: string) => windows.value.find((w) => w.phase === key);
const expected = (key: string) => {
  const w = windowOf(key);
  return w ? `Expected: ${w.text}` : '';
};
const moved = (key: string) => {
  const w = windowOf(key);
  return w?.movedFrom ? `This window moved. It was ${w.movedFrom}.` : '';
};
const now = computed(() => {
  const p = PHASES[phaseIndex.value];
  if (closed.value || !p) return '';
  const w = expected(p.key);
  return `${p.label}${w ? `. ${w}` : ''}`;
});
const next = computed(() => {
  const p = PHASES[phaseIndex.value + 1];
  if (closed.value || !p) return '';
  const w = expected(p.key);
  return `${p.label}${w ? `. ${w}` : ''}`;
});

const OPTIONS: { value: Choice; label: string }[] = [
  { value: 'off', label: 'No emails about stages' },
  { value: 'act', label: 'Only when something is waiting for me' },
  { value: 'every', label: 'Every time the stage changes' },
];
async function pick(value: Choice) {
  problem.value = '';
  saved.value = '';
  try {
    choice.value = (await clientApi.setStageEmail(value)).choice;
    saved.value = 'Saved.';
  } catch {
    problem.value = PROBLEMS.saveFailed;
  }
}
</script>

<template>
  <section class="panel" aria-labelledby="path-heading">
    <h2 id="path-heading">Where we are</h2>
    <p v-if="phase === 'onboarding'" class="phase-line">You are in Onboarding, the first of three phases. Project and Wrap-up come next.</p>
    <dl v-if="!closed && (now || next)" class="now-next">
      <div v-if="now"><dt>Right now</dt><dd>{{ now }}</dd></div>
      <div v-if="next"><dt>Next</dt><dd>{{ next }}</dd></div>
    </dl>
    <ol class="phase-strip" :class="{ 'is-onboarding': phase === 'onboarding' }" aria-label="Project phases">
      <li v-for="(p, i) in PHASES" :key="p.key" :class="`phase-${phaseWord(i).toLowerCase()}`"
        :aria-current="i === phaseIndex && !closed ? 'step' : undefined">
        <span class="phase-dot" aria-hidden="true"><PortalIcon v-if="phaseWord(i) === 'Done'" name="check" /></span>
        <span class="phase-label">{{ p.label }}</span>
        <span class="phase-word">{{ phaseWord(i) }}<span v-if="i === phaseIndex && !closed" class="sr-only"> (current stage)</span></span>
        <span v-if="expected(p.key)" class="phase-window">{{ expected(p.key) }}</span>
        <span v-if="moved(p.key)" class="phase-window phase-moved">{{ moved(p.key) }}</span>
      </li>
    </ol>
    <fieldset v-if="choice !== null" class="stage-email">
      <legend>Email me when the stage changes</legend>
      <label v-for="o in OPTIONS" :key="o.value" class="stage-email-row">
        <input type="radio" name="stage-email" :value="o.value" :checked="choice === o.value" @change="pick(o.value)" />
        {{ o.label }}
      </label>
      <p class="hint" role="status">{{ saved || (choice === 'off' ? 'You will not get stage emails.' : 'You get at most one email for each stage change.') }}</p>
      <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    </fieldset>
  </section>
</template>

<style scoped>
.now-next { margin: 0 0 .75rem; display: grid; gap: .25rem; }
.now-next div { display: flex; gap: .5rem; flex-wrap: wrap; }
.now-next dt { font-weight: 700; min-width: 6rem; }
.now-next dd { margin: 0; }
.phase-window { font-size: var(--text-caption); color: var(--ink); }
.phase-moved { color: var(--muted); }
.stage-email { margin: 1rem 0 0; border: 0; padding: 0; }
.stage-email legend { font-weight: 700; padding: 0; }
.stage-email-row { display: flex; align-items: center; gap: .6rem; min-height: 44px; font-weight: 400; }
.stage-email-row input { flex: none; width: 1.25rem; height: 1.25rem; }
</style>
