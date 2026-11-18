<script setup lang="ts">
// Client Home (design.md section 5): welcome line and phase strip, Your next
// step, Where things stand, and the contact card. Blocks for later phases
// (decisions, this week, recent activity) stay hidden until they have content.
//
// Home also reads the step list (GET /me/steps) for two things the overview
// does not carry: whether a step is for this person or for the named approver
// (forYou), and each step's type, so owner work is said in the owner's words.
// If the step list cannot load, Home still works and treats every step as before.
import { computed, onMounted, ref } from 'vue';
import PortalIcon from '../components/PortalIcon.vue';
import StepLinkButton from '../components/StepLinkButton.vue';
import { useSession } from '../stores/session';
import { useOverview } from '../stores/overview';
import { clientApi, type ClientStep } from '../lib/clientApi';
import { copy, greeting, ownerDoing, PHASES, whereItHappens } from '../copy/client';
import { site } from '../config/site';

/** Lists on Home show at most this many items; the rest are on Getting started. */
const LIST_MAX = 4;

const session = useSession();
const overview = useOverview();
const steps = ref<ClientStep[] | null>(null);
const loading = ref(false);

async function load() {
  loading.value = true;
  const [, list] = await Promise.allSettled([overview.load(), clientApi.steps()]);
  steps.value = list.status === 'fulfilled' ? list.value.steps : null;
  loading.value = false;
}
onMounted(load);

const data = computed(() => overview.data);
const project = computed(() => data.value?.project ?? null);
const next = computed(() => data.value?.nextStep ?? null);
const hello = computed(() => greeting(new Date(), session.me?.displayName));
const contact = computed(() => data.value?.contact ?? null);

const stepById = computed(() => new Map((steps.value ?? []).map((s) => [s.id, s])));
/** false only when the step list says so; unknown steps count as this person's. */
const forYou = (id: string) => stepById.value.get(id)?.forYou !== false;
const nextForYou = computed(() => !next.value || forYou(next.value.id));

const yours = computed(() => (data.value?.waitingOnYou ?? []).filter((s) => forYou(s.id) && s.id !== next.value?.id));
const approvers = computed(() =>
  project.value?.isApprover ? [] : (data.value?.waitingOnYou ?? []).filter((s) => !forYou(s.id)),
);
const owners = computed(() =>
  (data.value?.waitingOnOwner ?? []).map((s) => {
    const full = stepById.value.get(s.id);
    return { id: s.id, text: ownerDoing({ title: s.title, type: full?.type, linkSlot: full?.linkSlot }) };
  }),
);

const closed = computed(() => project.value?.phase === 'closed');
const onboardingDone = computed(
  () => project.value?.phase === 'onboarding' && data.value !== null && data.value.stepsTotal > 0 && data.value.stepsDone >= data.value.stepsTotal,
);
const idleMessage = computed(() => (closed.value ? copy.wrappedUp : onboardingDone.value ? copy.allSet : copy.nothingNeeded));

const phaseIndex = computed(() => PHASES.findIndex((p) => p.key === project.value?.phase));
/** A closed project has every phase done, Wrap-up included. */
const phaseWord = (i: number) =>
  closed.value || i < phaseIndex.value ? 'Done' : i === phaseIndex.value ? 'Now' : 'Later';
</script>

<template>
  <h1>Home</h1>
  <div v-if="overview.failed" class="panel load-problem" role="status">
    <p>{{ copy.loadProblem }}</p>
    <button type="button" class="main-button" :disabled="loading" @click="load">
      {{ loading ? 'Trying again…' : 'Try again' }}
    </button>
    <p class="hint">If it keeps happening, <router-link :to="{ name: 'help' }">Help and contact</router-link> has other ways to reach {{ copy.owner }}.</p>
  </div>
  <p v-else-if="!data || (loading && !steps)" role="status">Loading…</p>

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
          <ol class="phase-strip" aria-label="Project phases">
            <li v-for="(p, i) in PHASES" :key="p.key" :class="`phase-${phaseWord(i).toLowerCase()}`"
              :aria-current="i === phaseIndex && !closed ? 'step' : undefined">
              <span class="phase-dot" aria-hidden="true"><PortalIcon v-if="phaseWord(i) === 'Done'" name="check" /></span>
              <span class="phase-label">{{ p.label }}</span>
              <span class="phase-word">{{ phaseWord(i) }}</span>
            </li>
          </ol>

          <section class="next-step" aria-labelledby="next-heading">
            <h2 id="next-heading">{{ closed ? 'Your project' : 'Your next step' }}</h2>
            <template v-if="next && !nextForYou">
              <h3>{{ next.title }}</h3>
              <p>{{ copy.approverNext }}</p>
              <p><router-link :to="{ name: 'getting-started', hash: `#step-${next.id}` }">See this step in Getting started</router-link></p>
            </template>
            <template v-else-if="next">
              <h3>{{ next.title }}</h3>
              <p v-if="next.body">{{ next.body }}</p>
              <template v-if="next.type === 'external_link' && next.link">
                <p class="where"><PortalIcon name="external" /> {{ whereItHappens(next) }}</p>
                <StepLinkButton :step="{ ...next, link: next.link }" @opened="load" />
              </template>
              <router-link v-else class="main-button" :to="{ name: 'getting-started', hash: `#step-${next.id}` }">
                {{ next.type === 'acknowledge' ? 'Go to the review step' : next.type === 'upload_request' ? 'See the documents needed' : 'Open this step' }}
              </router-link>
            </template>
            <p v-else>{{ idleMessage }}</p>
            <p v-if="project.phase === 'onboarding'" class="hint">
              {{ data.stepsDone }} of {{ data.stepsTotal }} onboarding steps done.
              <router-link :to="{ name: 'getting-started' }">See all steps</router-link>
            </p>
          </section>

          <section v-if="!closed" class="stand" aria-labelledby="stand-heading">
            <h2 id="stand-heading">Where things stand</h2>
            <div class="two-col">
              <div>
                <h3>Waiting on you</h3>
                <ul v-if="yours.length" class="plain-list">
                  <li v-for="s in yours.slice(0, LIST_MAX)" :key="s.id">
                    <router-link :to="{ name: 'getting-started', hash: `#step-${s.id}` }">{{ s.title }}</router-link>
                  </li>
                </ul>
                <p v-else>{{ next && nextForYou ? copy.nothingElse : 'Nothing right now.' }}</p>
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
