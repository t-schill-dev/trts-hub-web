<script setup lang="ts">
import ProblemNote from '../../components/ProblemNote.vue';
import { describe, type Problem } from '../../lib/problems';
import BaseTextarea from '../../ui/BaseTextarea.vue';
import BaseButton from '../../ui/BaseButton.vue';
// Your project: the design document first, then each module, in order. A deliverable starts after
// the one before it is approved. The named approver approves or asks for changes; everyone on the
// team can comment on the round. What has been approved is listed at the bottom.
import ClientInvoices from '../../components/ClientInvoices.vue';
import { computed, onMounted, ref, watch } from 'vue';
import PortalIcon from '../../components/PortalIcon.vue';
import DiscussionThread from '../../components/DiscussionThread.vue';
import { useSession } from '../../stores/session';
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
const failNote = ref<Problem>({ text: '', help: false });
const helpNote = ref(false);

async function load() {
  try {
    project.value = await clientApi.deliverables();
    failed.value = false;
  } catch (e) {
    if (!project.value) {
      failed.value = true;
      failNote.value = describe(e, 'We could not load your project just now. Please reload the page in a moment.');
    }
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
  if (d.state === 'approved') return 'This is approved.';
  if (d.state === 'locked') return 'This starts once the one before it is approved.';
  if (d.state === 'in_review') return 'It is ready for your review.';
  const asked = d.rounds[d.rounds.length - 1];
  if (asked?.decision?.outcome === 'changes_requested') return `Changes were asked for on round ${asked.roundNo}. ${owner} is working on it and will post the next round here.`;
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
  } catch (e) {
    const r = describe(e, 'That file could not be opened just now. Please try again.');
    problem.value = r.text;
    helpNote.value = r.help;
  }
}

// ---- decide and comment
const comment = ref<Record<string, string>>({});
const deciding = ref<{ roundId: string; mode: 'approve' | 'changes' } | null>(null);
const busy = ref(false);
const SAYS: Record<string, string> = {
  not_approver: 'Only the person named to approve this project can decide. You can still add a comment.',
  round_closed: 'That round is already closed. Please reload the page.',
  comment_required: 'Please say what should change before you ask for changes.',
};
async function act(work: () => Promise<Project>, after: () => void) {
  busy.value = true;
  problem.value = '';
  try {
    project.value = await work();
    after();
  } catch (e) {
    const r = describe(e, 'That did not go through, so nothing was saved. Please try again.', SAYS);
    problem.value = r.text;
    helpNote.value = r.help;
  } finally {
    busy.value = false;
  }
}
const sendComment = (r: Round) =>
  act(() => clientApi.commentRound(r.id, (comment.value[r.id] ?? '').trim()), () => (comment.value[r.id] = ''));
const decide = (r: Round, outcome: 'approved' | 'changes_requested') =>
  act(() => clientApi.decideRound(r.id, outcome, (comment.value[r.id] ?? '').trim()), () => {
    comment.value[r.id] = '';
    deciding.value = null;
  });
function askChanges(r: Round) {
  if (!(comment.value[r.id] ?? '').trim()) {
    problem.value = SAYS.comment_required!;
    helpNote.value = false;
    return;
  }
  void decide(r, 'changes_requested');
}
/** What was approved: each approved deliverable with the round and file that were approved. */
const approvals = computed(() =>
  (project.value?.deliverables ?? [])
    .filter((d) => d.state === 'approved')
    .map((d) => {
      const r = d.rounds.find((x) => x.decision?.outcome === 'approved');
      return { id: d.id, title: d.title, round: r, on: r?.decision?.decidedAt ?? d.approvedAt };
    }),
);
const session = useSession();
const myInitial = computed(() => (session.me && 'displayName' in session.me && session.me.displayName ? String(session.me.displayName)[0]!.toUpperCase() : '?'));
const hasDiscussion = (d: Deliverable) => !!openRound(d) || d.rounds.some((r) => r.comments.length || r.decision);
// Each part folds. Finished and not-yet-open parts start folded; the part in progress starts open.
const folded = ref<Record<string, boolean>>({});
const isOpen = (d: Deliverable) => !(folded.value[d.id] ?? (d.state === 'approved' || d.state === 'locked'));
const toggle = (d: Deliverable) => (folded.value[d.id] = isOpen(d));
const started = computed(() => project.value && project.value.phase !== 'onboarding');
const doneCount = computed(() => (project.value?.deliverables ?? []).filter((d) => d.state === 'approved').length);
</script>

<template>
  <h1>Your project</h1>
  <ProblemNote v-if="failed" :text="failNote.text" :help="failNote.help" />
  <p v-else-if="!project" role="status">Loading…</p>
  <template v-else>
    <p v-if="project.projectName" class="hint">{{ project.projectName }}</p>
    <ProblemNote :text="problem" :help="helpNote" />
    <section v-if="!started" class="panel">
      <p>Your project starts once the steps in <router-link :to="{ name: 'getting-started' }">Getting started</router-link> are done. {{ owner }} will let you know.</p>
    </section>
    <template v-else>
      <p class="hint">Each part is reviewed and approved before the next one starts. {{ doneCount }} of {{ project.deliverables.length }} done.</p>
      <ol class="deliverable-list" aria-label="Parts of your project, in order">
        <li v-for="(d, i) in project.deliverables" :key="d.id" class="card deliverable" :class="{ 'is-locked': d.state === 'locked' }">
          <div class="deliverable-head">
            <h2>
              <BaseButton type="button" class="fold-btn" :aria-expanded="isOpen(d)" :aria-controls="`dbody-${d.id}`" @click="toggle(d)">
                <PortalIcon name="chevron" class="fold-chev" :class="{ 'is-open': isOpen(d) }" />
                <span class="deliverable-no">{{ i + 1 }}.</span> {{ d.title }}
              </BaseButton>
            </h2>
            <span class="tag" :class="stateOf(d).tag">
              <PortalIcon v-if="d.state === 'approved'" name="check" /> {{ stateWords(d) }}
            </span>
          </div>
          <div v-show="isOpen(d)" :id="`dbody-${d.id}`" class="deliverable-body">
          <p>{{ line(d) }}</p>
          <div v-if="openRound(d)" class="round-now">
            <h3>{{ roundLabel(openRound(d)!) }}</h3>
            <p>Please review by <strong>{{ formatCalendarDate(openRound(d)!.dueOn) }}</strong>.</p>
            <p v-if="openRound(d)!.note" class="hint block-note">{{ openRound(d)!.note }}</p>
            <p>
              <a v-if="openRound(d)!.linkUrl" class="button-link" :href="openRound(d)!.linkUrl!" target="_blank" rel="noopener noreferrer"><PortalIcon name="external" />Open the delivery<span class="sr-only"> (opens in a new tab)</span></a>
              <BaseButton v-else-if="openRound(d)!.document?.available" type="button" @click="openFile(openRound(d)!)" icon="external">Open {{ openRound(d)!.document!.name }}</BaseButton>
              <span v-else class="hint">This file is no longer available. Please ask {{ owner }}.</span>
            </p>
          </div>
          <details v-if="earlier(d).length" class="earlier-rounds">
            <summary>Earlier rounds ({{ earlier(d).length }})</summary>
            <ul>
              <li v-for="r in earlier(d)" :key="r.id">
                <strong>{{ roundLabel(r) }}</strong>, sent {{ formatDate(r.postedAt) }}.
                <a v-if="r.linkUrl" :href="r.linkUrl" target="_blank" rel="noopener noreferrer">Open the delivery<span class="sr-only"> (opens in a new tab)</span></a>
                <BaseButton v-else-if="r.document?.available" type="button" variant="link" icon="external" @click="openFile(r)">Open {{ r.document.name }}</BaseButton>
              </li>
            </ul>
          </details>
          <section v-if="hasDiscussion(d)" class="discussion" :aria-labelledby="`disc-${d.id}`">
            <h3 :id="`disc-${d.id}`">Discussion</h3>
            <div v-if="openRound(d)" class="composer">
              <span class="avatar me" aria-hidden="true">{{ myInitial }}</span>
              <div class="composer-body">
                <label :for="`c-${openRound(d)!.id}`" class="sr-only">{{ project.isApprover ? 'Your comments' : 'Add a comment' }}</label>
                <BaseTextarea :id="`c-${openRound(d)!.id}`" v-model="comment[openRound(d)!.id]" rows="2" maxlength="4000" placeholder="Add a comment…"></BaseTextarea>
                <div class="row-actions">
                  <BaseButton type="button" variant="secondary" :disabled="busy || !(comment[openRound(d)!.id] ?? '').trim()" @click="sendComment(openRound(d)!)" icon="send">Send comment<span class="sr-only"> on {{ d.title }}</span></BaseButton>
                  <template v-if="project.isApprover">
                    <BaseButton type="button" :disabled="busy" @click="deciding = { roundId: openRound(d)!.id, mode: 'approve' }" icon="check">Approve<span class="sr-only"> {{ d.title }}</span></BaseButton>
                    <BaseButton type="button" variant="secondary" :disabled="busy" @click="askChanges(openRound(d)!)" icon="pencil">Request changes<span class="sr-only"> to {{ d.title }}</span></BaseButton>
                  </template>
                </div>
                <p v-if="project.isApprover" class="hint">To ask for changes, write what should change above, then choose Request changes. {{ owner }} gets your comments with it.</p>
                <p v-else class="hint">Your approver decides. You can read and comment.</p>
                <div v-if="deciding?.roundId === openRound(d)!.id" class="confirm" role="group" :aria-label="`Approve ${d.title}`">
              <p><strong>Approve "{{ d.title }}"?</strong> This closes the review and cannot be undone.<template v-if="i + 1 < project.deliverables.length"> The next part opens.</template></p>
              <div class="row-actions">
                <BaseButton type="button" :disabled="busy" @click="decide(openRound(d)!, 'approved')" icon="check">Yes, approve</BaseButton>
                <BaseButton type="button" variant="secondary" :disabled="busy" @click="deciding = null" icon="undo">Not yet</BaseButton>
              </div>
            </div>
              </div>
            </div>
            <DiscussionThread :rounds="d.rounds" :owner-name="owner" :label="`Discussion on ${d.title}`" />
          </section>
          </div>
        </li>
      </ol>
      <section v-if="approvals.length" class="panel" aria-labelledby="approved-h">
        <h2 id="approved-h">What you've approved</h2>
        <ul>
          <li v-for="a in approvals" :key="a.id">
            <strong>{{ a.title }}</strong><template v-if="a.round"> (round {{ a.round.roundNo }}<template v-if="a.round.document">, {{ a.round.document.name }}</template>)</template>, approved {{ formatDate(a.on) }}.
          </li>
        </ul>
      </section>
    </template>
    <ClientInvoices />
  </template>
</template>
