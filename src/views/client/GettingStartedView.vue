<script setup lang="ts">
import { PROBLEMS } from '../../copy/problems';
import ProblemNote from '../../components/ProblemNote.vue';
import { describe, type Problem } from '../../lib/problems';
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
import { clientFiles, clientProposal } from '../../lib/filesApi';

const data = ref<ClientSteps | null>(null);
const failed = ref(false);
const failNote = ref<Problem>({ text: '', help: false });
const helpNote = ref(false);
const problem = ref('');
const overview = useOverview();
const proposal = ref<{ id: string; name: string } | null>(null);
const route = useRoute();

async function load() {
  try {
    data.value = await clientApi.steps();
    failed.value = false;
  } catch (e) {
    // Keep what is on screen if a background refresh fails; only show the problem when there is nothing yet.
    if (!data.value) {
      failed.value = true;
      failNote.value = describe(e, PROBLEMS.loadSteps);
    }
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

// The team's own checklist of documents asked for: a tick is theirs alone (the owner never sees it), and the
// owner still marks each document Received.
const ticked = ref<Set<string>>(new Set());
onMounted(() => clientFiles.ticks?.().then((ids) => (ticked.value = new Set(ids))).catch(() => undefined));
async function toggleTick(id: string, on: boolean) {
  const next = new Set(ticked.value);
  if (on) next.add(id);
  else next.delete(id);
  ticked.value = next;
  try {
    await clientFiles.setTick?.(id, on);
  } catch (e) {
    const back = new Set(ticked.value);
    if (on) back.delete(id);
    else back.add(id);
    ticked.value = back;
    const r = describe(e, PROBLEMS.saveFailed);
    problem.value = r.text;
    helpNote.value = r.help;
  }
}

const steps = computed(() => data.value?.steps ?? []);
// Uploading documents is the client's job, so that step never reads as waiting on the owner.
const shownState = (s: ClientStep) => (s.type === 'upload_request' && s.state === 'waiting_on_owner' ? 'not_started' : s.state);
const isReview = (s: ClientStep) => s.type === 'approval' || s.type === 'acknowledge';

// Review and approve: Approve, or Request changes with a note.
const asking = ref<string | null>(null);
const note = ref('');
const deciding = ref(false);
async function decide(s: ClientStep, decision: 'approve' | 'changes') {
  if (decision === 'changes' && !note.value.trim()) {
    problem.value = 'Tell us what to change, so we know what to do.';
    helpNote.value = false;
    return;
  }
  deciding.value = true;
  problem.value = '';
  try {
    await clientApi.decide(s.id, { decision, comment: decision === 'changes' ? note.value.trim() : undefined });
    asking.value = null;
    note.value = '';
    refresh();
  } catch (e) {
    const r = describe(e, PROBLEMS.decideFailed);
    problem.value = r.text;
    helpNote.value = r.help;
  } finally {
    deciding.value = false;
  }
}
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
  <ProblemNote v-if="failed" :text="failNote.text" :help="failNote.help" />
  <p v-else-if="!data" role="status">Loading…</p>
  <p v-else-if="steps.length === 0">{{ copy.setUp }}</p>

  <template v-else>
    <p class="progress-line"><strong>{{ doneCount }} of {{ steps.length }} done</strong></p>
    <p v-if="allDone" class="ok-note"><PortalIcon name="check" /> {{ copy.allSet }}</p>
    <ProblemNote :text="problem" :help="helpNote" />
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
          <p v-if="!s.forYou">{{ copy.approverOnly }}</p>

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
                <span v-if="i.status !== 'received'" class="own-tick">
                  <input :id="`own-${i.id}`" type="checkbox" :checked="ticked.has(i.id)" @change="toggleTick(i.id, ($event.target as HTMLInputElement).checked)" />
                  <label :for="`own-${i.id}`">{{ i.label }}<span class="sr-only">: we have it ready</span></label>
                </span>
                <span v-else>{{ i.label }}</span>
                <span class="tag" :class="i.status === 'received' ? 'tag-done' : 'tag-waiting'">
                  {{ i.status === 'received' ? 'Received' : 'Still needed' }}
                </span>
              </li>
            </ul>
            <p v-if="s.state !== 'done'">Upload your documents in <router-link :to="{ name: 'files' }">Files</router-link>. Tick each one you have ready, as your own checklist: only your team sees the ticks.</p>
          </template>

          <p v-if="s.link && (s.type === 'info' || isReview(s))">
            <a class="main-button" :href="s.link" target="_blank" rel="noopener noreferrer">Open {{ isReview(s) ? 'it to review' : 'the link' }} <PortalIcon name="external" /><span class="sr-only"> {{ copy.newTab }}</span></a>
          </p>

          <template v-if="isReview(s)">
            <template v-if="s.state === 'done'">
              <p>Approved<template v-if="s.completedByName"> by {{ s.completedByName }}</template><template v-if="s.completedAt"> on {{ formatDateTime(s.completedAt) }}</template>.</p>
            </template>
            <p v-else-if="s.changesRequested">{{ copy.changesSent(copy.owner) }}</p>
            <template v-else-if="s.forYou && s.state !== 'locked'">
              <div v-if="asking !== s.id" class="row-actions">
                <button type="button" :disabled="deciding" @click="decide(s, 'approve')">Approve</button>
                <button type="button" class="secondary" :disabled="deciding" @click="asking = s.id; note = ''">Request changes</button>
              </div>
              <form v-else novalidate @submit.prevent="decide(s, 'changes')">
                <label :for="`change-${s.id}`">What should change?</label>
                <textarea :id="`change-${s.id}`" v-model="note" rows="3" maxlength="2000"></textarea>
                <div class="row-actions">
                  <button type="submit" :disabled="deciding">Send my request</button>
                  <button type="button" class="secondary" :disabled="deciding" @click="asking = null">Cancel</button>
                </div>
              </form>
            </template>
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

<style scoped>
.own-tick { display: inline-flex; align-items: center; gap: .5rem; }
.own-tick input { width: 1.25rem; height: 1.25rem; accent-color: var(--done-fg); }
</style>
