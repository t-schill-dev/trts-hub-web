<script setup lang="ts">
import BaseButton from '../ui/BaseButton.vue';
// Client Home (DESIGN.md: Layout, Components): welcome line and phase strip, Your next
// step, Where things stand, and the contact card. Blocks for later phases
// (decisions, this week, recent activity) stay hidden until they have content.
//
// The overview decides who each step is for: nextStep is always one this person
// can do; approverStep (only when they have none) and waitingOnApprover are the
// named approver's. List items carry type and linkSlot, so owner work is said in
// the owner's words.
import { computed, onMounted, ref } from 'vue';
import PortalIcon from '../components/PortalIcon.vue';
import ThisWeek from '../components/ThisWeek.vue';
import StepLinkButton from '../components/StepLinkButton.vue';
import { useSession } from '../stores/session';
import { useOverview } from '../stores/overview';
import { copy, greeting, ownerDoing, PHASES, whereItHappens } from '../copy/client';
import { site } from '../config/site';

/** Lists on Home show at most this many items; the rest are on Getting started. */
const LIST_MAX = 4;

const session = useSession();
const overview = useOverview();
const loading = ref(false);

async function load() {
  loading.value = true;
  await overview.load();
  loading.value = false;
}
onMounted(load);

const data = computed(() => overview.data);
const project = computed(() => data.value?.project ?? null);
/** The course review belongs to the owner (Getting started shows it as "Waiting on" the owner, and
 *  the client does nothing until it is done), so it is never the client's next step or theirs to wait on. */
const ownersReview = (s: { type: string; state?: string }) => s.type === 'acknowledge' && s.state !== 'done';
const rawNext = computed(() => data.value?.nextStep ?? null);
const next = computed(() => (rawNext.value && !ownersReview(rawNext.value) ? rawNext.value : null));
const hello = computed(() => greeting(new Date(), session.me?.displayName));
const contact = computed(() => data.value?.contact ?? null);

/** The approver's step, shown on the card only when this person has nothing of their own. */
const approverStep = computed(() => (next.value ? null : data.value?.approverStep ?? null));

/** Uploading documents is the client's job, even when the API lists the step as the owner's. */
const ownersUpload = computed(() => (data.value?.waitingOnOwner ?? []).filter((s) => s.type === 'upload_request'));
const yours = computed(() => [...(data.value?.waitingOnYou ?? []).filter((s) => !ownersReview(s)), ...ownersUpload.value]);
const approvers = computed(() => data.value?.waitingOnApprover ?? []);
const owners = computed(() => {
  const reviews = [rawNext.value, ...(data.value?.waitingOnYou ?? [])].filter((s) => s && ownersReview(s));
  return [...reviews, ...(data.value?.waitingOnOwner ?? []).filter((s) => s.type !== 'upload_request')].map((s) => ({ id: s!.id, text: ownerDoing(s!) }));
});

const closed = computed(() => project.value?.phase === 'closed');
const onboardingDone = computed(
  () => project.value?.phase === 'onboarding' && data.value !== null && data.value.stepsTotal > 0 && data.value.stepsDone >= data.value.stepsTotal,
);
// The card and the "Waiting on you" list read the same data: if the list has steps, the card never says nothing needs you.
const idleMessage = computed(() =>
  closed.value ? copy.wrappedUp
  : yours.value.length ? copy.stepsBelow(yours.value.length)
  : onboardingDone.value ? copy.allSet
  : copy.nothingNeeded,
);

const phaseIndex = computed(() => PHASES.findIndex((p) => p.key === project.value?.phase));
/** A closed project has every phase done, Wrap-up included. */
const phaseWord = (i: number) =>
  closed.value || i < phaseIndex.value ? 'Done' : i === phaseIndex.value ? 'Now' : 'Later';
</script>

<template>
  <h1>Home</h1>
  <div v-if="overview.failed" class="panel load-problem" role="status">
    <p>{{ copy.loadProblem }}</p>
    <BaseButton type="button" class="main-button" :disabled="loading" @click="load" icon="undo">
      {{ loading ? 'Trying again…' : 'Try again' }}
    </BaseButton>
    <p class="hint">If it keeps happening, <router-link :to="{ name: 'help' }">Help and contact</router-link> has other ways to reach {{ copy.owner }}.</p>
  </div>
  <p v-else-if="!data" role="status">Loading…</p>

  <template v-else>
    <p class="welcome">{{ hello }} <template v-if="project">Here is where your project stands.</template></p>

    <div class="home-grid">
      <div class="home-main">
        <section v-if="!project" class="panel">
          <h2>Your next step</h2>
          <p>{{ copy.setUp }}</p>
          <p>When there is something for you, it will show up here as one clear step.</p>
        </section>

        <template v-else>
          <section class="next-step" aria-labelledby="next-heading">
            <h2 id="next-heading">{{ closed ? 'Your project' : 'Your next step' }}</h2>
            <template v-if="next">
              <h3>{{ next.title }}</h3>
              <p v-if="next.body">{{ next.body }}</p>
              <template v-if="next.type === 'external_link' && next.link">
                <p class="where"><PortalIcon name="external" /> {{ whereItHappens(next) }}</p>
                <StepLinkButton :step="{ ...next, link: next.link }" @opened="load" />
              </template>
              <router-link v-else class="main-button" :to="{ name: 'getting-started', hash: `#step-${next.id}` }">
                <PortalIcon :name="next.type === 'upload_request' ? 'eye' : 'external'" />{{ next.type === 'upload_request' ? 'See the documents needed' : 'Open this step' }}
              </router-link>
            </template>
            <template v-else-if="approverStep && !closed">
              <h3>{{ approverStep.title }}</h3>
              <p>{{ copy.approverNext }}</p>
              <p><router-link :to="{ name: 'getting-started', hash: `#step-${approverStep.id}` }">See this step in Getting started</router-link></p>
            </template>
            <p v-else>{{ idleMessage }}</p>
            <p v-if="project.phase === 'onboarding'" class="hint">
              {{ data.stepsDone }} of {{ data.stepsTotal }} onboarding steps done.
              <router-link :to="{ name: 'getting-started' }">See all steps</router-link>
            </p>
          </section>

          <section v-if="!closed" class="panel stand" aria-labelledby="stand-heading">
            <h2 id="stand-heading">Where things stand</h2>
            <div class="two-col">
              <div>
                <h3>Waiting on you</h3>
                <ul v-if="yours.length" class="plain-list">
                  <li v-for="s in yours.slice(0, LIST_MAX)" :key="s.id">
                    <router-link :to="{ name: 'getting-started', hash: `#step-${s.id}` }">{{ s.title }}</router-link>
                  </li>
                </ul>
                <p v-else>{{ next ? copy.nothingElse : 'Nothing right now.' }}</p>
                <p v-if="yours.length > LIST_MAX" class="hint">
                  And {{ yours.length - LIST_MAX }} more in <router-link :to="{ name: 'getting-started' }">Getting started</router-link>.
                </p>

                <template v-if="approvers.length">
                  <h3>{{ copy.waitingOnApprover }}</h3>
                  <ul class="plain-list">
                    <li v-for="s in approvers.slice(0, LIST_MAX)" :key="s.id">{{ s.title }}</li>
                  </ul>
                </template>
              </div>
              <div>
                <h3>{{ copy.ownerWorking }}</h3>
                <ul v-if="owners.length" class="plain-list">
                  <li v-for="s in owners.slice(0, LIST_MAX)" :key="s.id">{{ s.text }}</li>
                </ul>
                <p v-else>Nothing right now.</p>
                <p v-if="owners.length > LIST_MAX" class="hint">
                  And {{ owners.length - LIST_MAX }} more in <router-link :to="{ name: 'getting-started' }">Getting started</router-link>.
                </p>
              </div>
            </div>
          </section>

          <ThisWeek />

          <section class="panel" aria-labelledby="path-heading">
            <h2 id="path-heading">Where we are</h2>
            <p v-if="project.phase === 'onboarding'" class="phase-line">You are in Onboarding, the first of three phases. Project and Wrap-up come next.</p>
            <ol class="phase-strip" :class="{ 'is-onboarding': project.phase === 'onboarding' }" aria-label="Project phases">
              <li v-for="(p, i) in PHASES" :key="p.key" :class="`phase-${phaseWord(i).toLowerCase()}`"
                :aria-current="i === phaseIndex && !closed ? 'step' : undefined">
                <span class="phase-dot" aria-hidden="true"><PortalIcon v-if="phaseWord(i) === 'Done'" name="check" /></span>
                <span class="phase-label">{{ p.label }}</span>
                <span class="phase-word">{{ phaseWord(i) }}</span>
              </li>
            </ol>
          </section>

        </template>
      </div>

      <aside class="home-side" aria-labelledby="contact-heading">
        <section class="contact-card">
          <h2 id="contact-heading">Your contact</h2>
          <p v-if="contact?.name" class="contact-name">{{ contact.name }}</p>
          <p v-if="contact?.title">{{ contact.title }}</p>
          <p v-if="contact?.email"><a :href="`mailto:${contact.email}`">{{ contact.email }}</a></p>
          <p v-else><router-link :to="{ name: 'help' }">Help and contact</router-link></p>
          <p>{{ site.replyPromise }}</p>
        </section>
      </aside>
    </div>
  </template>
</template>
