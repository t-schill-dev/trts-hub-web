<script setup lang="ts">
// Getting started (DESIGN.md section 6, D10, D11): the onboarding steps in
// three groups, each with what to do, where it happens and its status in words.
import { computed, nextTick, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import PortalIcon from '../../components/PortalIcon.vue';
import StepLinkButton from '../../components/StepLinkButton.vue';
import { clientApi, type ClientSteps, type ClientStep } from '../../lib/clientApi';
import { ApiError } from '../../lib/api';
import { useOverview } from '../../stores/overview';
import { copy, GROUPS, groupOf, stateTone, stateWord, whereItHappens, type GroupKey } from '../../copy/client';
import { formatDateTime } from '../../lib/format';

const data = ref<ClientSteps | null>(null);
const failed = ref(false);
const busy = ref(false);
const status = ref('');
const problem = ref('');
const overview = useOverview();
const route = useRoute();

async function load() {
  try {
    data.value = await clientApi.steps();
    failed.value = false;
  } catch {
    failed.value = true;
  }
}
onMounted(async () => {
  if (!overview.data) overview.load();
  await load();
  if (route.hash) {
    await nextTick();
    document.querySelector<HTMLElement>(route.hash)?.focus();
  }
});

const steps = computed(() => data.value?.steps ?? []);
const finished = (s: ClientStep) => s.state === 'done' || s.state === 'skipped';
const doneCount = computed(() => steps.value.filter(finished).length);
const allDone = computed(() => steps.value.length > 0 && doneCount.value === steps.value.length);
const groups = computed(() =>
  (Object.keys(GROUPS) as GroupKey[])
    .map((key) => {
      const list = steps.value.filter((s) => groupOf(s) === key);
      return { key, title: GROUPS[key], steps: list, done: list.filter(finished).length };
    })
    .filter((g) => g.steps.length > 0),
);
const contactEmail = computed(() => overview.data?.contact.email ?? '');
const received = (s: ClientStep) => s.items.filter((i) => i.status === 'received').length;

async function acknowledge(s: ClientStep) {
  busy.value = true;
  status.value = '';
  problem.value = '';
  try {
    await clientApi.acknowledge(s.id);
    status.value = copy.reviewedSaved;
  } catch (e) {
    problem.value =
      e instanceof ApiError && e.code === 'step_not_open'
        ? 'Someone on your team already confirmed this. The list below is up to date.'
        : 'That did not save just now. Please try again in a moment.';
  } finally {
    busy.value = false;
    await load();
    overview.load();
  }
}

function refresh() {
  load();
  overview.load();
}
</script>

<template>
  <h1>Getting started</h1>
  <p v-if="failed" class="problem" role="alert">We could not load your steps just now. Please reload the page in a moment.</p>
  <p v-else-if="!data" role="status">Loading…</p>
  <p v-else-if="steps.length === 0">{{ copy.setUp }}</p>

  <template v-else>
    <p class="progress-line"><strong>{{ doneCount }} of {{ steps.length }} done</strong></p>
    <p v-if="allDone" class="ok-note"><PortalIcon name="check" /> {{ copy.allSet }}</p>
    <p class="sr-only" role="status" aria-live="polite">{{ status }}</p>
    <p v-if="status" class="ok-note" aria-hidden="true"><PortalIcon name="check" /> {{ status }}</p>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>

    <details v-for="g in groups" :key="g.key" class="step-group" :open="g.done < g.steps.length || allDone">
      <summary>
        <h2>{{ g.title }}</h2>
        <span class="group-count">{{ g.done }} of {{ g.steps.length }} done</span>
      </summary>
      <ol class="task-list">
        <li v-for="s in g.steps" :id="`step-${s.id}`" :key="s.id" class="task" tabindex="-1">
          <div class="task-head">
            <h3>{{ s.title }}</h3>
            <span class="tag" :class="`tag-${stateTone(s.state)}`">{{ stateWord(s) }}</span>
          </div>
          <p v-if="s.body">{{ s.body }}</p>
          <p v-if="!s.forYou" class="hint">{{ copy.approverOnly }}</p>

          <template v-if="s.type === 'external_link' && s.state !== 'skipped'">
            <p class="where"><PortalIcon name="external" /> {{ whereItHappens(s) }}</p>
            <p v-if="!s.link && s.state !== 'done'">{{ copy.linkComing }}</p>
            <StepLinkButton v-else-if="s.link && s.state !== 'locked' && s.state !== 'done' && s.forYou"
              :step="{ ...s, link: s.link }" @opened="refresh" />
          </template>

          <template v-if="s.type === 'upload_request' && s.state !== 'skipped'">
            <p v-if="s.items.length === 0">{{ copy.itemsComing }}</p>
            <template v-else>
              <p>{{ received(s) }} of {{ s.items.length }} received</p>
              <ul class="item-list">
                <li v-for="i in s.items" :key="i.id">
                  <span>{{ i.label }}</span>
                  <span class="tag" :class="i.status === 'received' ? 'tag-done' : 'tag-you'">
                    {{ i.status === 'received' ? 'Received' : 'Still needed' }}
                  </span>
                </li>
              </ul>
              <p v-if="s.state !== 'done' && contactEmail" class="hint">{{ copy.sendItems(contactEmail) }}</p>
            </template>
          </template>

          <template v-if="s.type === 'acknowledge'">
            <button v-if="s.state === 'not_started' && s.forYou" type="button" class="main-button" :disabled="busy"
              @click="acknowledge(s)">
              {{ copy.reviewed }}
            </button>
            <p v-else-if="s.state === 'done'" class="hint">
              Confirmed<template v-if="s.completedByName"> by {{ s.completedByName }}</template>
              on {{ formatDateTime(s.completedAt) }}.
            </p>
          </template>
        </li>
      </ol>
    </details>
  </template>
</template>
