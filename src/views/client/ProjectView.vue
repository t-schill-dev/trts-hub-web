<script setup lang="ts">
// Your project: the design document first, then each module, in order. A deliverable starts after
// the one before it is approved. Rounds and Approve / Request changes arrive in the next step.
import { computed, onMounted, ref, watch } from 'vue';
import PortalIcon from '../../components/PortalIcon.vue';
import { site } from '../../config/site';
import { DELIVERABLE_STATE, roundLabel } from '../../copy/client';
import { clientApi } from '../../lib/clientApi';
import { clientFiles } from '../../lib/filesApi';
import { formatCalendarDate, formatDate } from '../../lib/format';
import { usePolling } from '../../lib/usePolling';
import type { z } from 'zod';
import type { clientDeliverablesResponse } from '../../contract';

type Project = z.output<typeof clientDeliverablesResponse>;
type Deliverable = Project['deliverables'][number];
type Round = Deliverable['rounds'][number];

const project = ref<Project | null>(null);
const failed = ref(false);

async function load() {
  try {
    project.value = await clientApi.deliverables();
    failed.value = false;
  } catch {
    if (!project.value) failed.value = true;
  }
}
usePolling(load);
onMounted(load);

const owner = site.ownerFirstName;
const stateOf = (d: Deliverable) => DELIVERABLE_STATE[d.state];
const stateWords = (d: Deliverable) => {
  const s = stateOf(d);
  return 'named' in s ? `${owner} ${s.label}` : s.label;
};
/** One calm line under the title, saying who has the ball and why. */
function line(d: Deliverable) {
  if (d.state === 'approved') return 'You approved this.';
  if (d.state === 'locked') return 'This starts once the one before it is approved.';
  if (d.state === 'in_review') return 'It is ready for your review.';
  return d.kind === 'design_document'
    ? `${owner} is analysing your material and writing the design document. You will see it here when it is ready to review.`
    : `${owner} is preparing this. You will see it here when it is ready to review.`;
}
/** The round the client is asked to review now: the newest one, while the deliverable waits on them. */
const openRound = (d: Deliverable): Round | null => (d.state === 'in_review' ? d.rounds[d.rounds.length - 1] ?? null : null);
const earlier = (d: Deliverable) => d.rounds.filter((r) => r !== openRound(d));

// Opening a round is noted once per person, so the owner can see it was looked at.
const noted = new Set<string>();
watch(project, (p) => {
  for (const d of p?.deliverables ?? []) {
    const r = openRound(d);
    if (r && !noted.has(r.id)) {
      noted.add(r.id);
      void clientApi.roundViewed(r.id).catch(() => noted.delete(r.id));
    }
  }
});

const problem = ref('');
async function openFile(r: Round) {
  problem.value = '';
  try {
    window.open(await clientFiles.downloadUrl(r.document!.id), '_blank', 'noopener');
  } catch {
    problem.value = 'That file could not be opened just now. Please try again.';
  }
}
const started = computed(() => project.value && project.value.phase !== 'onboarding');
const doneCount = computed(() => (project.value?.deliverables ?? []).filter((d) => d.state === 'approved').length);
</script>

<template>
  <h1>Your project</h1>
  <p v-if="failed" class="problem" role="alert">We could not load your project just now. Please reload the page in a moment.</p>
  <p v-else-if="!project" role="status">Loading…</p>
  <template v-else>
    <p v-if="project.projectName" class="hint">{{ project.projectName }}</p>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <section v-if="!started" class="panel">
      <p>Your project starts once the steps in <router-link :to="{ name: 'getting-started' }">Getting started</router-link> are done. {{ owner }} will let you know.</p>
    </section>
    <template v-else>
      <p class="hint">Each part is reviewed and approved before the next one starts. {{ doneCount }} of {{ project.deliverables.length }} done.</p>
      <ol class="deliverable-list" aria-label="Parts of your project, in order">
        <li v-for="(d, i) in project.deliverables" :key="d.id" class="card deliverable" :class="{ 'is-locked': d.state === 'locked' }">
          <div class="deliverable-head">
            <h2><span class="deliverable-no">{{ i + 1 }}.</span> {{ d.title }}</h2>
            <span class="tag" :class="stateOf(d).tag">
              <PortalIcon v-if="d.state === 'approved'" name="check" /> {{ stateWords(d) }}
            </span>
          </div>
          <p>{{ line(d) }}</p>
          <div v-if="openRound(d)" class="round-now">
            <h3>{{ roundLabel(openRound(d)!, d.includedRounds) }}</h3>
            <p>Please review by <strong>{{ formatCalendarDate(openRound(d)!.dueOn) }}</strong>.</p>
            <p v-if="openRound(d)!.note" class="hint block-note">{{ openRound(d)!.note }}</p>
            <p>
              <a v-if="openRound(d)!.linkUrl" class="button-link" :href="openRound(d)!.linkUrl!" target="_blank" rel="noopener noreferrer">Open the delivery<span class="sr-only"> (opens in a new tab)</span></a>
              <button v-else-if="openRound(d)!.document?.available" type="button" @click="openFile(openRound(d)!)">Open {{ openRound(d)!.document!.name }}</button>
              <span v-else class="hint">This file is no longer available. Please ask {{ owner }}.</span>
            </p>
          </div>
          <details v-if="earlier(d).length" class="earlier-rounds">
            <summary>Earlier rounds ({{ earlier(d).length }})</summary>
            <ul>
              <li v-for="r in earlier(d)" :key="r.id">
                <strong>{{ roundLabel(r, d.includedRounds) }}</strong>, sent {{ formatDate(r.postedAt) }}.
                <a v-if="r.linkUrl" :href="r.linkUrl" target="_blank" rel="noopener noreferrer">Open the delivery<span class="sr-only"> (opens in a new tab)</span></a>
                <button v-else-if="r.document?.available" type="button" class="link" @click="openFile(r)">Open {{ r.document.name }}</button>
              </li>
            </ul>
          </details>
        </li>
      </ol>
    </template>
  </template>
</template>
