<script setup lang="ts">
// Client Home (DESIGN.md section 5): welcome line and phase strip, Your next
// step, Where things stand, and the contact card. Blocks for later phases
// (decisions, this week, recent activity) stay hidden until they have content.
import { computed, onMounted } from 'vue';
import PortalIcon from '../components/PortalIcon.vue';
import StepLinkButton from '../components/StepLinkButton.vue';
import { useSession } from '../stores/session';
import { useOverview } from '../stores/overview';
import { copy, greeting, PHASES, whereItHappens } from '../copy/client';
import { site } from '../config/site';

const session = useSession();
const overview = useOverview();
onMounted(() => overview.load());

const data = computed(() => overview.data);
const project = computed(() => data.value?.project ?? null);
const next = computed(() => data.value?.nextStep ?? null);
const hello = computed(() => greeting(new Date(), session.me?.displayName));

const phaseIndex = computed(() => PHASES.findIndex((p) => p.key === project.value?.phase));
const phaseWord = (i: number) => (i < phaseIndex.value ? 'Done' : i === phaseIndex.value ? 'Now' : 'Later');
</script>

<template>
  <h1>Home</h1>
  <p v-if="overview.failed" class="problem" role="alert">
    We could not load your project just now. Please reload the page in a moment.
  </p>
  <p v-else-if="!data" role="status">Loading…</p>

  <template v-else>
    <p class="welcome">{{ hello }} <template v-if="project">Here is where your project stands.</template></p>

    <section v-if="!project" class="panel">
      <h2>Your next step</h2>
      <p>{{ copy.setUp }}</p>
      <p>When there is something for you, it will show up here as one clear step.</p>
    </section>

    <div v-else class="home-grid">
      <div class="home-main">
        <ol class="phase-strip" aria-label="Project phases">
          <li v-for="(p, i) in PHASES" :key="p.key" :class="`phase-${phaseWord(i).toLowerCase()}`"
            :aria-current="i === phaseIndex ? 'step' : undefined">
            <span class="phase-dot" aria-hidden="true"><PortalIcon v-if="i < phaseIndex" name="check" /></span>
            <span class="phase-label">{{ p.label }}</span>
            <span class="phase-word">{{ phaseWord(i) }}</span>
          </li>
        </ol>

        <section class="next-step" aria-labelledby="next-heading">
          <h2 id="next-heading">Your next step</h2>
          <template v-if="next">
            <h3>{{ next.title }}</h3>
            <p v-if="next.body">{{ next.body }}</p>
            <template v-if="next.type === 'external_link' && next.link">
              <p class="where"><PortalIcon name="external" /> {{ whereItHappens(next) }}</p>
              <StepLinkButton :step="{ ...next, link: next.link }" @opened="overview.load()" />
            </template>
            <router-link v-else class="main-button" :to="{ name: 'getting-started', hash: `#step-${next.id}` }">
              {{ next.type === 'acknowledge' ? 'Go to the review step' : next.type === 'upload_request' ? 'See the documents needed' : 'Open this step' }}
            </router-link>
          </template>
          <p v-else>{{ copy.nothingNeeded }}</p>
          <p v-if="project.phase === 'onboarding'" class="hint">
            {{ data.stepsDone }} of {{ data.stepsTotal }} onboarding steps done.
            <router-link :to="{ name: 'getting-started' }">See all steps</router-link>
          </p>
        </section>

        <section aria-labelledby="stand-heading">
          <h2 id="stand-heading">Where things stand</h2>
          <div class="two-col">
            <div>
              <h3>Waiting on you</h3>
              <ul v-if="data.waitingOnYou.length" class="plain-list">
                <li v-for="s in data.waitingOnYou" :key="s.id">{{ s.title }}</li>
              </ul>
              <p v-else>Nothing right now.</p>
            </div>
            <div>
              <h3>{{ copy.ownerWorking }}</h3>
              <ul v-if="data.waitingOnOwner.length" class="plain-list">
                <li v-for="s in data.waitingOnOwner" :key="s.id">{{ s.title }}</li>
              </ul>
              <p v-else>Nothing right now.</p>
            </div>
          </div>
        </section>
      </div>

      <aside class="home-side" aria-labelledby="contact-heading">
        <section class="contact-card">
          <h2 id="contact-heading">Your contact</h2>
          <p class="contact-name">{{ data.contact.name }}</p>
          <p>{{ data.contact.title }}</p>
          <p><a :href="`mailto:${data.contact.email}`">{{ data.contact.email }}</a></p>
          <p>{{ site.replyPromise }}</p>
        </section>
      </aside>
    </div>
  </template>
</template>
