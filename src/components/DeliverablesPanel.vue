<script setup lang="ts">
import BaseInput from '../ui/BaseInput.vue';
import BaseTextarea from '../ui/BaseTextarea.vue';
import BaseButton from '../ui/BaseButton.vue';
// Deliverables on the admin client page (Phase 5a): the design document first, then each module.
// The owner adds, renames, reorders and removes them; the assistant only reads. A deliverable is
// locked until the one before it is approved. The owner posts each round (a file, or a link on the final
// delivery), sees when the client first looked at it, and reads the approver's decision and the comments.
import { computed, onMounted, ref } from 'vue';
import { scrollToTarget } from '../lib/focusTarget';
import { site } from '../config/site';
import { adminApi, explain } from '../lib/adminApi';
import DiscussionThread from './DiscussionThread.vue';
import { adminFiles } from '../lib/filesApi';
import { roundLabel } from '../copy/client';
import PortalIcon from './PortalIcon.vue';
import DragHandle from './DragHandle.vue';
import { useDragReorder } from '../lib/dragReorder';
import { formatCalendarDate, formatDate, formatDateTime } from '../lib/format';
import { ApiError } from '../lib/api';
import { useSession } from '../stores/session';
import ConfirmDialog from './ConfirmDialog.vue';
import type { z } from 'zod';
import type { adminDeliverablesResponse } from '../contract';

const props = defineProps<{ organizationId: string; projectId: string; focus?: string }>();
const emit = defineEmits<{ changed: [] }>();
const session = useSession();

type Listing = z.output<typeof adminDeliverablesResponse>;
type Item = Listing['deliverables'][number];

const phase = ref<Listing['phase'] | null>(null);
const items = ref<Item[] | null>(null);
const failed = ref(false);
const notice = ref<{ ok: boolean; text: string } | null>(null);
const busy = ref(false);

async function load() {
  try {
    const r = await adminApi.deliverables(props.projectId);
    phase.value = r.phase;
    items.value = r.deliverables;
    failed.value = false;
  } catch {
    failed.value = true;
  }
}
onMounted(async () => {
  await load();
  if (props.focus) {
    folded.value[props.focus] = false;
    scrollToTarget(`deliverable-${props.focus}`);
  }
});

/** Run a change, show the new list or a plain sentence, never leave the buttons stuck. */
async function run(change: () => Promise<{ deliverables: Item[] }>, okText: string) {
  busy.value = true;
  notice.value = null;
  try {
    items.value = (await change()).deliverables;
    notice.value = { ok: true, text: okText };
    emit('changed');
    return true;
  } catch (e) {
    notice.value = { ok: false, text: explain(e instanceof ApiError ? e.code : 'unknown') };
    return false;
  } finally {
    busy.value = false;
  }
}

const STATE = {
  approved: 'Approved',
  locked: 'Locked until the one before is approved',
  waiting_owner: 'Your turn',
  in_review: 'With the client for review',
} as const;
const TAG = { approved: 'tag-done', locked: 'tag-later', waiting_owner: 'tag-waiting', in_review: 'tag-working' } as const;

const canAdd = computed(() => session.isOwner && phase.value === 'project');

// ---- add
const adding = ref(false);
const form = ref({ title: '', reviewDays: 5, isFinal: false });
const missing = ref('');
async function add() {
  if (!form.value.title.trim()) {
    missing.value = 'Type a title for the deliverable.';
    return;
  }
  missing.value = '';
  const ok = await run(
    () => adminApi.addDeliverable(props.projectId, { title: form.value.title.trim(), reviewDays: form.value.reviewDays, isFinal: form.value.isFinal }),
    `"${form.value.title.trim()}" added at the end of the list.`,
  );
  if (ok) {
    form.value = { title: '', reviewDays: 5, isFinal: false };
    adding.value = false;
  }
}

// ---- edit
const editing = ref<string | null>(null);
const edit = ref({ title: '', reviewDays: 5, isFinal: false });
function startEdit(d: Item) {
  editing.value = d.id;
  edit.value = { title: d.title, reviewDays: d.reviewDays, isFinal: d.isFinal };
}
async function saveEdit(d: Item) {
  if (!edit.value.title.trim()) {
    missing.value = 'Type a title for the deliverable.';
    return;
  }
  missing.value = '';
  const body = d.kind === 'design_document'
    ? { title: edit.value.title.trim(), reviewDays: edit.value.reviewDays }
    : { title: edit.value.title.trim(), reviewDays: edit.value.reviewDays, isFinal: edit.value.isFinal };
  if (await run(() => adminApi.updateDeliverable(d.id, body), 'Saved.')) editing.value = null;
}

// Each deliverable folds and starts folded; a notification that points at one opens it.
const folded = ref<Record<string, boolean>>({});
const isOpen = (d: Item) => !(folded.value[d.id] ?? true);
const toggle = (d: Item) => (folded.value[d.id] = isOpen(d));
/** Owner view of a round: counted only, with a quiet note when it is past the usual number. */
const roundLabelOwner = (r: Round, d: Item) => (r.extra ? `${roundLabel(r)} (usual: ${d.includedRounds})` : roundLabel(r));

// ---- post a round
type Round = Item['rounds'][number];
const posting = ref<string | null>(null);
const how = ref<'file' | 'link'>('file');
const round = ref({ file: null as File | null, link: '', note: '' });
const uploading = ref(false);
const postProblem = ref('');
const canPost = (d: Item) => session.isOwner && phase.value === 'project' && d.state === 'waiting_owner';
function startPost(d: Item) {
  posting.value = d.id;
  how.value = 'file';
  round.value = { file: null, link: '', note: '' };
  missing.value = '';
  postProblem.value = '';
}
function fileChosen(event: Event) {
  const input = event.target as HTMLInputElement;
  round.value.file = input.files?.[0] ?? null;
}
const UPLOAD_PROBLEMS: Record<string, string> = {
  file_type_not_accepted: 'That file type is not accepted. Use PDF, Word, Excel, PowerPoint, PNG, JPG, text, CSV, MP4 or MP3.',
  upload_start_failed: 'The upload could not start, so nothing was sent. Please try again.',
  upload_refused: 'The file storage did not accept the upload, so nothing was saved. Please try again.',
  upload_connection_lost: 'The connection dropped during the upload, so nothing was posted. Please try again.',
  file_rejected: 'The file that arrived did not match its name or size, so it was not saved. Please check the file and try again.',
  upload_check_failed: 'The file arrived but did not pass the check, so nothing was posted. Please try again.',
};
async function postRound(d: Item) {
  if (how.value === 'file' ? !round.value.file : !round.value.link.trim()) {
    missing.value = how.value === 'file' ? 'Choose the file to post.' : 'Paste the link to post.';
    return;
  }
  missing.value = '';
  postProblem.value = '';
  busy.value = true;
  notice.value = null;
  try {
    let body: { documentId?: string; linkUrl?: string; note: string };
    if (how.value === 'file') {
      uploading.value = true;
      const documentId = await adminFiles(props.organizationId).upload(round.value.file!, { folder: 'from_owner' }, () => {});
      body = { documentId: documentId || undefined, note: round.value.note };
    } else {
      body = { linkUrl: round.value.link.trim(), note: round.value.note };
    }
    items.value = (await adminApi.postRound(d.id, body)).deliverables;
    notice.value = { ok: true, text: `Round posted for "${d.title}". The client sees it now.` };
    posting.value = null;
  } catch (e) {
    const code = e instanceof ApiError ? e.code : 'unknown';
    // Shown beside the form (the panel notice can be out of sight), and kept as the panel notice too.
    postProblem.value = UPLOAD_PROBLEMS[code] ?? explain(code);
    notice.value = { ok: false, text: postProblem.value };
  } finally {
    uploading.value = false;
    busy.value = false;
  }
}
async function openRoundFile(r: Round) {
  try {
    window.open(await adminFiles(props.organizationId).downloadUrl(r.document!.id), '_blank', 'noopener');
  } catch {
    notice.value = { ok: false, text: 'The file could not be opened just now. Please try again.' };
  }
}

// ---- comment on the open round
const reply = ref<Record<string, string>>({});
const ownerName = site.ownerFirstName;
const ownerInitial = ownerName[0]!.toUpperCase();
/** The round the client is reviewing now; only the owner comments on it from here. */
const openRoundOf = (d: Item): Round | null => (session.isOwner && d.state === 'in_review' ? d.rounds[d.rounds.length - 1] ?? null : null);
const commentCount = (d: Item) => d.rounds.reduce((n, r) => n + r.comments.length, 0);
/** Due date and whether the client has looked, in words. */
const roundLine = (r: Round) =>
  `due ${formatCalendarDate(r.dueOn)} · ${r.firstViewedAt ? `first looked at ${formatDateTime(r.firstViewedAt)}` : r.frozen ? 'closed' : 'not opened yet'}`;
async function sendReply(r: Round) {
  busy.value = true;
  notice.value = null;
  try {
    items.value = (await adminApi.commentRound(r.id, (reply.value[r.id] ?? '').trim())).deliverables;
    reply.value[r.id] = '';
  } catch (e) {
    notice.value = { ok: false, text: explain(e instanceof ApiError ? e.code : 'unknown') };
  } finally {
    busy.value = false;
  }
}

// ---- move and remove
/** The row snaps into place at once; the server's answer (which also settles who is locked) replaces it, and a refusal puts the old order back. */
async function moveTo(id: string, toIndex: number) {
  const before = items.value;
  if (!before) return;
  const from = before.findIndex((x) => x.id === id);
  if (from < 0 || toIndex === from) return;
  const list = [...before];
  const [item] = list.splice(from, 1);
  list.splice(toIndex, 0, item!);
  items.value = list;
  notice.value = null;
  try {
    items.value = (await adminApi.moveDeliverable(id, { toIndex })).deliverables;
    emit('changed');
  } catch (e) {
    items.value = before;
    notice.value = { ok: false, text: explain(e instanceof ApiError ? e.code : 'unknown') };
  }
}
/** A deliverable that was already approved, or has rounds, asks first: moving it changes what the client sees in order. */
const warnMove = ref<{ id: string; toIndex: number; title: string } | null>(null);
function askMove(id: string, toIndex: number) {
  const d = items.value?.find((x) => x.id === id);
  if (d && (d.state === 'approved' || d.rounds.length)) warnMove.value = { id, toIndex, title: d.title };
  else moveTo(id, toIndex);
}
async function confirmMove() {
  const w = warnMove.value;
  warnMove.value = null;
  if (w) await moveTo(w.id, w.toIndex);
}
const move = (d: Item, direction: 'up' | 'down') => askMove(d.id, items.value!.findIndex((x) => x.id === d.id) + (direction === 'up' ? -1 : 1));
/** Drag and drop: every deliverable can be picked up and dropped, the design document and approved ones included. */
const movable = (_d: Item) => true;
const reorder = useDragReorder({
  ids: () => (items.value ?? []).map((x) => x.id),
  canDrop: (i) => !!items.value && movable(items.value[i]!),
  onMove: askMove,
});
const removing = ref<string | null>(null);
async function remove(d: Item) {
  if (await run(() => adminApi.removeDeliverable(d.id), `"${d.title}" removed.`)) removing.value = null;
}
const canMoveUp = (i: number) => !!items.value && i > 0;
const canMoveDown = (i: number) => !!items.value && i < items.value.length - 1;
const canRemove = (d: Item) => d.state !== 'approved';
/** The owner can mark one approved by hand once something was posted; the client's own approval does the same by itself. */
const approving = ref<string | null>(null);
const canApprove = (d: Item) => session.isOwner && d.state !== 'approved' && d.state !== 'locked' && d.rounds.length > 0;
async function approve(d: Item) {
  if (await run(() => adminApi.approveDeliverable(d.id), `"${d.title}" marked approved.`)) approving.value = null;
}
</script>

<template>
  <h2 id="deliverables-heading">Deliverables</h2>
  <p v-if="failed" class="problem" role="alert">We could not load the deliverables. Please reload the page.</p>
  <p v-else-if="!items" role="status">Loading…</p>
  <template v-else>
    <p v-if="notice" :class="notice.ok ? 'ok' : 'problem'" :role="notice.ok ? 'status' : 'alert'">{{ notice.text }}</p>
    <p v-if="phase === 'onboarding'" class="hint">The design document appears here when you move the project to the Project phase.</p>
    <p v-else-if="!items.length" class="hint">No deliverables yet.</p>
    <p v-if="phase !== 'onboarding'" class="hint">The design document comes first. Each module after it opens when the one before is approved. Each one is posted for review as a file or a link.</p>
    <ol class="deliverable-list" aria-label="Deliverables, in order">
      <li v-for="(d, i) in items" :id="`deliverable-${d.id}`" :key="d.id" class="deliverable panel" :class="{ 'is-open': isOpen(d), 'is-done': d.state === 'approved', ...reorder.rowClass(i, d.id) }"
        @dragover="reorder.over($event, i)" @drop.prevent="reorder.drop(i)">
        <div class="deliverable-head" @click="toggle(d)">
          <DragHandle v-if="session.isOwner && movable(d)" :label="d.title"  @click.stop @dragstart="reorder.start($event, d.id)" @dragend="reorder.end()" @up="canMoveUp(i) && move(d, 'up')" @down="canMoveDown(i) && move(d, 'down')" />
          <span class="d-dot" :data-state="d.state" aria-hidden="true"><PortalIcon v-if="d.state === 'approved'" name="check" /></span>
          <h3>
            <BaseButton type="button" class="fold-btn" :aria-expanded="isOpen(d)" :aria-controls="`dbody-${d.id}`" @click.stop="toggle(d)">
              <span class="deliverable-no">{{ i + 1 }}.</span> {{ d.title }}
            </BaseButton>
          </h3>
          <span class="tag" :class="TAG[d.state]">{{ STATE[d.state] }}</span>
          <span v-if="session.isOwner && d.state !== 'approved'" class="icon-actions" @click.stop>
          </span>
          <PortalIcon name="chevron" class="row-chev" :class="{ 'is-open': isOpen(d) }" />
        </div>
        <div v-show="isOpen(d)" :id="`dbody-${d.id}`" class="deliverable-body">
        <p class="hint">
          {{ d.reviewDays }} business days to review<template v-if="d.isFinal"> · Final delivery</template><template v-if="d.kind === 'design_document'"> · Design document</template>
        </p>
        <details class="discussion" :open="props.focus === d.id">
          <summary :id="`disc-${d.id}`">Discussion ({{ commentCount(d) }})</summary>
          <form v-if="openRoundOf(d)" class="composer" novalidate @submit.prevent="sendReply(openRoundOf(d)!)">
            <span class="avatar me" aria-hidden="true">{{ ownerInitial }}</span>
            <div class="composer-body">
              <label :for="`rc-${openRoundOf(d)!.id}`" class="sr-only">Comment on round {{ openRoundOf(d)!.roundNo }}</label>
              <BaseTextarea :id="`rc-${openRoundOf(d)!.id}`" v-model="reply[openRoundOf(d)!.id]" rows="2" maxlength="4000" placeholder="Add a comment…"></BaseTextarea>
              <div class="row-actions"><BaseButton type="submit" variant="secondary" :disabled="busy || !(reply[openRoundOf(d)!.id] ?? '').trim()" icon="send" icon-only :title="`Send comment on ${d.title}`">Send comment<span class="sr-only"> on {{ d.title }}</span></BaseButton></div>
            </div>
          </form>
          <p v-else-if="session.isOwner" class="hint">You can add a comment while a round is with the client.</p>
          <ul v-if="d.rounds.length" class="round-history" :aria-label="`Rounds of ${d.title}`">
            <li v-for="(r, ri) in [...d.rounds].reverse()" :key="r.id">
              <details v-if="ri > 0" class="past-round">
                <summary><strong>{{ roundLabelOwner(r, d) }}</strong> · posted {{ formatDate(r.postedAt) }}</summary>
                <p class="round-line">{{ roundLine(r) }}</p>
                <a v-if="r.linkUrl" :href="r.linkUrl" target="_blank" rel="noopener noreferrer">Open the link<span class="sr-only"> (opens in a new tab)</span></a>
                <BaseButton v-else-if="r.document?.available" type="button" variant="link" @click="openRoundFile(r)">{{ r.document.name }}</BaseButton>
                <span v-else-if="r.document" class="tag tag-later">File no longer available</span>
                <span v-if="r.note" class="hint block-note">{{ r.note }}</span>
              </details>
              <template v-else>
                <strong>{{ roundLabelOwner(r, d) }}</strong>
                · posted {{ formatDate(r.postedAt) }} · {{ roundLine(r) }}
                <a v-if="r.linkUrl" :href="r.linkUrl" target="_blank" rel="noopener noreferrer">Open the link<span class="sr-only"> (opens in a new tab)</span></a>
                <BaseButton v-else-if="r.document?.available" type="button" variant="link" @click="openRoundFile(r)">{{ r.document.name }}</BaseButton>
                <span v-else-if="r.document" class="tag tag-later">File no longer available</span>
                <span v-if="r.note" class="hint block-note">{{ r.note }}</span>
              </template>
            </li>
          </ul>
          <DiscussionThread :rounds="d.rounds" :owner-name="ownerName" :label="`Discussion on ${d.title}`" />
        </details>
        <form v-if="editing === d.id" class="confirm" novalidate @submit.prevent="saveEdit(d)">
          <label :for="`t-${d.id}`">Title</label>
          <BaseInput :id="`t-${d.id}`" v-model="edit.title" maxlength="200" />
          <label :for="`r-${d.id}`">Business days to review</label>
          <BaseInput :id="`r-${d.id}`" v-model.number="edit.reviewDays" type="number" min="1" max="30" />
          <label v-if="d.kind !== 'design_document'" class="check"><input v-model="edit.isFinal" type="checkbox" /> This is the final delivery</label>
          <p v-if="missing" class="problem" role="alert">{{ missing }}</p>
          <div class="row-actions">
            <BaseButton type="submit" :disabled="busy" icon="check">Save deliverable</BaseButton>
            <BaseButton type="button" variant="secondary" @click="(editing = null), (missing = '')" icon="close">Cancel</BaseButton>
          </div>
        </form>
        <div v-else-if="session.isOwner && d.state !== 'approved'" class="row-actions">
          <BaseButton v-if="canApprove(d) && approving !== d.id" type="button" class="compact" :disabled="busy" @click="approving = d.id" icon="check">Mark approved<span class="sr-only">: {{ d.title }}</span></BaseButton>
          <BaseButton type="button" variant="secondary" class="compact" :disabled="busy" @click="startEdit(d)" icon="pencil" icon-only title="Edit">Edit<span class="sr-only">: {{ d.title }}</span></BaseButton>
          <BaseButton v-if="canPost(d) && posting !== d.id" type="button" :disabled="busy" @click="startPost(d)" icon="send">Post round {{ d.rounds.length + 1 }}<span class="sr-only">: {{ d.title }}</span></BaseButton>
          <BaseButton v-if="canRemove(d) && removing !== d.id" type="button" variant="secondary" class="compact" :disabled="busy" @click="removing = d.id" icon="trash" icon-only title="Remove">Remove<span class="sr-only">: {{ d.title }}</span></BaseButton>
        </div>
        <div v-if="approving === d.id" class="confirm" role="group" :aria-label="`Mark ${d.title} approved`">
          <p><strong>Mark “{{ d.title }}” approved?</strong> The open round closes and the next deliverable opens. Use this when the client said yes outside the portal. A client who approves in the portal does this by itself.</p>
          <div class="row-actions">
            <BaseButton type="button" :disabled="busy" @click="approve(d)" icon="check">Yes, mark approved</BaseButton>
            <BaseButton type="button" variant="secondary" :disabled="busy" @click="approving = null" icon="close">Cancel</BaseButton>
          </div>
        </div>
        <form v-if="posting === d.id" class="confirm" novalidate @submit.prevent="postRound(d)">
          <p><strong>Post round {{ d.rounds.length + 1 }}</strong>: the client has {{ d.reviewDays }} business days to review it<template v-if="d.rounds.length >= d.includedRounds"> (more than the usual {{ d.includedRounds }}, in case you charge for it)</template>.</p>
          <fieldset>
            <legend>What are you posting?</legend>
            <label class="check"><input v-model="how" type="radio" value="file" /> A file</label>
            <label class="check"><input v-model="how" type="radio" value="link" /> A link</label>
          </fieldset>
          <template v-if="how === 'file'">
            <label :for="`f-${d.id}`">File</label>
            <input :id="`f-${d.id}`" type="file" @change="fileChosen" />
            <p class="hint">It is saved in Files (From you to the client) and cannot be removed while this round uses it.</p>
          </template>
          <template v-else>
            <label :for="`l-${d.id}`">Link (https)</label>
            <BaseInput :id="`l-${d.id}`" v-model="round.link" type="url" maxlength="500" />
          </template>
          <label :for="`n-${d.id}`">Note for the client (optional)</label>
          <BaseTextarea :id="`n-${d.id}`" v-model="round.note" rows="3" maxlength="2000"></BaseTextarea>
          <p v-if="missing" class="problem" role="alert">{{ missing }}</p>
          <p v-if="postProblem" class="problem" role="alert">{{ postProblem }}</p>
          <p v-if="uploading" role="status">Uploading…</p>
          <div class="row-actions">
            <BaseButton type="submit" :disabled="busy" icon="send">Post round</BaseButton>
            <BaseButton type="button" variant="secondary" :disabled="busy" @click="(posting = null), (missing = '')" icon="close">Cancel</BaseButton>
          </div>
        </form>
        <div v-if="removing === d.id" class="confirm" role="group" :aria-label="`Remove ${d.title}`">
          <p>Remove "{{ d.title }}"? The client will no longer see it.</p>
          <div class="row-actions">
            <BaseButton type="button" variant="caution" :disabled="busy" @click="remove(d)" icon="trash">Yes, remove it</BaseButton>
            <BaseButton type="button" variant="secondary" @click="removing = null">Keep it</BaseButton>
          </div>
        </div>
        </div>
      </li>
    </ol>
    <ConfirmDialog :open="!!warnMove" :title="`Move “${warnMove?.title}”?`" confirm-label="Yes, move it" :busy="busy" @confirm="confirmMove" @cancel="warnMove = null">
      <p>This deliverable was already approved or has rounds. Moving it only changes the order the client sees. Its approval and rounds stay as they are.</p>
    </ConfirmDialog>
    <template v-if="canAdd">
      <BaseButton v-if="!adding" type="button" variant="secondary" @click="adding = true" icon="plus">Add deliverable</BaseButton>
      <form v-else class="confirm" novalidate @submit.prevent="add">
        <label for="new-deliverable">Title</label>
        <BaseInput id="new-deliverable" v-model="form.title" maxlength="200" />
        <label for="new-review">Business days to review</label>
        <BaseInput id="new-review" v-model.number="form.reviewDays" type="number" min="1" max="30" />
        <label class="check"><input v-model="form.isFinal" type="checkbox" /> This is the final delivery</label>
        <p v-if="missing" class="problem" role="alert">{{ missing }}</p>
        <div class="row-actions">
          <BaseButton type="submit" :disabled="busy" icon="plus">Add deliverable</BaseButton>
          <BaseButton type="button" variant="secondary" @click="(adding = false), (missing = '')" icon="close">Cancel</BaseButton>
        </div>
      </form>
    </template>
  </template>
</template>

<style scoped>
/* Deliverables as rows, like the steps and the clients list: a white card each, a green check once approved, the whole row opens it. */
.deliverable-list { gap: .5rem; }
.deliverable.panel { padding: 0; border: 1px solid var(--line); border-radius: var(--radius-panel); background: var(--white); }
.deliverable.is-locked { background: var(--white); }
.deliverable-head { align-items: center; flex-wrap: nowrap; justify-content: flex-start; gap: .875rem; min-height: 56px; padding: .75rem 1.25rem; cursor: pointer; }
.deliverable-head h3 { flex: 1; min-width: 0; margin: 0; font-family: var(--font-serif); font-weight: 600; font-size: var(--text-subtitle); }
.deliverable.is-done h3 { color: var(--muted); }
.d-dot { flex: none; display: inline-grid; place-content: center; width: 1.75rem; height: 1.75rem; border-radius: 50%; border: 2px solid var(--pebble); background: var(--white); color: var(--white); }
.d-dot :deep(.icon) { width: 1rem; height: 1rem; stroke-width: 3; }
.d-dot[data-state='approved'] { background: var(--done-fg); border-color: var(--done-fg); }
.d-dot[data-state='waiting_owner'], .d-dot[data-state='in_review'] { border-color: var(--navy); box-shadow: 0 0 0 3px var(--sea-soft); }
.deliverable .tag { border-radius: 999px; padding: 0 .6rem; }
.row-chev { flex: none; transition: transform var(--motion-fast, .15s) var(--ease-out, ease-out); }
.row-chev.is-open { transform: rotate(180deg); }
.deliverable-body { padding: .25rem 1.25rem 1rem calc(1.25rem + 1.75rem + .875rem); border-top: 1px solid var(--row-line); }
@media (max-width: 47.99rem) {
  .deliverable-head { flex-wrap: wrap; padding: .75rem 1rem; }
  .deliverable-body { padding: .25rem 1rem 1rem; }
}
@media (prefers-reduced-motion: reduce) { .row-chev { transition: none; } }
</style>
