<script setup lang="ts">
// Getting started (DESIGN.md: Components; decisions D10, D11): the onboarding steps in
// three groups, each with what to do, where it happens and its status in words.
import { computed, nextTick, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import PortalIcon from '../../components/PortalIcon.vue';
import CommentThread from '../../components/CommentThread.vue';
import { site } from '../../config/site';
import StepLinkButton from '../../components/StepLinkButton.vue';
import { clientApi, type ClientSteps, type ClientStep } from '../../lib/clientApi';
import { useOverview } from '../../stores/overview';
import { copy, GROUPS, groupOf, stateTone, stateWord, whereItHappens, type GroupKey } from '../../copy/client';
import { formatDateTime } from '../../lib/format';
import { usePolling } from '../../lib/usePolling';
import { clientProposal } from '../../lib/filesApi';

const data = ref<ClientSteps | null>(null);
const failed = ref(false);
const problem = ref('');
const overview = useOverview();
const proposal = ref<{ id: string; name: string } | null>(null);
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
/** The first step that is not finished, across all groups: the dot with a ring. */
/** The progress line runs only through steps finished in order from the top. */
const filledIds = computed(() => {
  const ids = new Set<string>();
  for (const s of steps.value) {
    if (!finished(s)) break;
    ids.add(s.id);
  }
  return ids;
});
const currentId = computed(() => steps.value.find((s) => !finished(s))?.id ?? null);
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
    <p v-if="proposal" class="hint">Your proposal and signed documents are in <router-link :to="{ name: 'files' }">Files</router-link>.</p>

    <details v-for="g in groups" :key="g.key" class="step-group" :open="g.done < g.steps.length || allDone">
      <summary>
        <h2>{{ g.title }}</h2>
        <span class="group-count">{{ g.done }} of {{ g.steps.length }} done</span>
      </summary>
      <ol class="task-list timeline">
        <li v-for="s in g.steps" :id="`step-${s.id}`" :key="s.id" class="task" :class="{ 'is-done': finished(s), 'is-filled': filledIds.has(s.id), 'is-current': s.id === currentId }" tabindex="-1">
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
            <p v-if="s.items.length">{{ received(s) }} of {{ s.items.length }} received</p>
            <ul v-if="s.items.length" class="item-list">
              <li v-for="i in s.items" :key="i.id">
                <span>{{ i.label }}</span>
                <span class="tag" :class="i.status === 'received' ? 'tag-done' : 'tag-waiting'">
                  {{ i.status === 'received' ? 'Received' : 'Still needed' }}
                </span>
              </li>
            </ul>
            <p v-if="s.state !== 'done'" class="hint">{{ copy.uploadInFiles }} <router-link :to="{ name: 'actions' }">Actions</router-link> · <router-link :to="{ name: 'files' }">Files</router-link></p>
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
