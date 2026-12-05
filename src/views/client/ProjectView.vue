<script setup lang="ts">
// Your project: the design document first, then each module, in order. A deliverable starts after
// the one before it is approved. Rounds and Approve / Request changes arrive in the next step.
import { computed, onMounted, ref } from 'vue';
import PortalIcon from '../../components/PortalIcon.vue';
import { site } from '../../config/site';
import { DELIVERABLE_STATE } from '../../copy/client';
import { clientApi } from '../../lib/clientApi';
import { usePolling } from '../../lib/usePolling';
import type { z } from 'zod';
import type { clientDeliverablesResponse } from '../../contract';

type Project = z.output<typeof clientDeliverablesResponse>;
type Deliverable = Project['deliverables'][number];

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
const started = computed(() => project.value && project.value.phase !== 'onboarding');
const doneCount = computed(() => (project.value?.deliverables ?? []).filter((d) => d.state === 'approved').length);
</script>

<template>
  <h1>Your project</h1>
  <p v-if="failed" class="problem" role="alert">We could not load your project just now. Please reload the page in a moment.</p>
  <p v-else-if="!project" role="status">Loading…</p>
  <template v-else>
    <p v-if="project.projectName" class="hint">{{ project.projectName }}</p>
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
        </li>
      </ol>
    </template>
  </template>
</template>
