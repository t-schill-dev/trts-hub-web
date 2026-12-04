<script setup lang="ts">
// Getting started (DESIGN.md: Components; decisions D10, D11): the onboarding steps in
// three groups, each with what to do, where it happens and its status in words.
import { computed, nextTick, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import PortalIcon from '../../components/PortalIcon.vue';
import CommentThread from '../../components/CommentThread.vue';
import { site } from '../../config/site';
import ItemUpload from '../../components/ItemUpload.vue';
import StepLinkButton from '../../components/StepLinkButton.vue';
import { clientApi, type ClientSteps, type ClientStep } from '../../lib/clientApi';
import { useOverview } from '../../stores/overview';
import { copy, GROUPS, groupOf, stateTone, stateWord, whereItHappens, type GroupKey } from '../../copy/client';
import { formatDateTime } from '../../lib/format';
import { usePolling } from '../../lib/usePolling';
import { clientDownloadUrl, clientProposal } from '../../lib/filesApi';

const data = ref<ClientSteps | null>(null);
const failed = ref(false);
const problem = ref('');
const overview = useOverview();
const proposal = ref<{ id: string; name: string } | null>(null);
async function openProposal() {
  if (!proposal.value) return;
  try {
    window.location.assign(await clientDownloadUrl(proposal.value.id));
  } catch {
    problem.value = 'The proposal did not open. Please try again.';
  }
}
const route = useRoute();

async function load() {
  try {
    data.value = await clientApi.steps();
    failed.value = false;
  } catch {
    // Keep what is on screen if a background refresh fails; only show the problem when there is nothing yet.
    if (!data.value) failed.value = true;
  }
}
// Pick up owner changes (step status, comment threads) without a reload.
usePolling(load);
onMounted(async () => {
  if (!overview.data) overview.load();
  clientProposal().then((p) => (proposal.value = p)).catch(() => (proposal.value = null));
  await load();
  if (route.hash) {
    await nextTick();
    document.querySelector<HTMLElement>(route.hash)?.focus();
  }
});

const steps = computed(() => data.value?.steps ?? []);
// The course review belongs to the owner: while it is open, it reads as waiting on the owner, not as not started.
// Uploading documents is the client's job, so that step never reads as waiting on the owner.
const shownState = (s: ClientStep) =>
  s.type === 'acknowledge' && s.state === 'not_started' ? 'waiting_on_owner'
  : s.type === 'upload_request' && s.state === 'waiting_on_owner' ? 'not_started'
  : s.state;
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
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <section v-if="proposal" class="panel" aria-labelledby="proposal-heading">
      <h2 id="proposal-heading">Your proposal</h2>
      <p>{{ proposal.name }}</p>
      <button type="button" class="secondary" @click="openProposal">Download your proposal</button>
    </section>

    <details v-for="g in groups" :key="g.key" class="step-group" :open="g.done < g.steps.length || allDone">
      <summary>
        <h2>{{ g.title }}</h2>
        <span class="group-count">{{ g.done }} of {{ g.steps.length }} done</span>
      </summary>
      <ol class="task-list">
        <li v-for="s in g.steps" :id="`step-${s.id}`" :key="s.id" class="task" tabindex="-1">
          <div class="task-head">
            <h3>{{ s.title }}</h3>
            <span class="tag" :class="`tag-${stateTone(shownState(s))}`">{{ stateWord({ ...s, state: shownState(s) }) }}</span>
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
            <template v-if="s.items.length === 0">
              <p>{{ copy.itemsComing }}</p>
              <p v-if="s.forYou && s.state !== 'done' && s.state !== 'locked'"><ItemUpload label="a document" @uploaded="refresh" /></p>
            </template>
            <template v-else>
              <p>{{ received(s) }} of {{ s.items.length }} received</p>
              <ul class="item-list">
                <li v-for="i in s.items" :key="i.id">
                  <span>{{ i.label }}</span>
                  <span class="tag" :class="i.status === 'received' ? 'tag-done' : 'tag-waiting'">
                    {{ i.status === 'received' ? 'Received' : 'Still needed' }}
                  </span>
                  <ItemUpload v-if="i.status !== 'received' && s.forYou && s.state !== 'done' && s.state !== 'locked'"
                    :item-id="i.id" :label="i.label" @uploaded="load" />
                </li>
              </ul>
              <p v-if="s.forYou && s.state !== 'done' && s.state !== 'locked'"><ItemUpload label="another document" @uploaded="refresh" /></p>
              <p v-if="s.state !== 'done' && contactEmail" class="hint">{{ copy.sendItems(contactEmail) }}</p>
            </template>
          </template>

          <template v-if="s.type === 'acknowledge'">
            <p v-if="s.state !== 'done'" class="hint">{{ copy.reviewWaiting }}</p>
            <p v-else class="hint">
              Done<template v-if="s.completedAt"> on {{ formatDateTime(s.completedAt) }}</template>.
            </p>
          </template>

          <CommentThread
            :step-title="s.title"
            :owner-mode="false"
            :owner-name="site.ownerFirstName"
            :load="() => clientApi.comments(s.id)"
            :post="(text: string) => clientApi.addComment(s.id, text)"
          />
        </li>
      </ol>
    </details>
  </template>
</template>
