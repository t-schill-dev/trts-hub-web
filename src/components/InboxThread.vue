<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
import BaseButton from '../ui/BaseButton.vue';
import BaseTextarea from '../ui/BaseTextarea.vue';
import BaseTooltip from '../ui/BaseTooltip.vue';
// One client conversation for staff: client messages, comments on steps, project parts and requirements, your
// replies and your private notes, oldest first, opened at the newest with a divider where the unread ones start.
// Used by the Inbox and by a client's Messages tab. Replies go to the project conversation. Private notes are
// for the team only and are never sent to a client. Refreshes every 45 seconds while the page is visible.
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { adminApi } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import { usePolling } from '../lib/usePolling';
import { scrollToTarget } from '../lib/focusTarget';
import { placeLink } from '../lib/clientItems';
import { formatDateTime } from '../lib/format';
import { site } from '../config/site';
import type { InboxThreadResponse } from '../contract';

type Item = InboxThreadResponse['items'][number];
const props = defineProps<{
  projectId: string;
  /** The owner replies, adds notes and makes tasks; the assistant reads. */
  canWrite: boolean;
  /** A client's Messages tab shows the project conversation and notes only; comments stay on their own tabs. */
  onlyMessages?: boolean;
  /** Hide the title and the done button (the client page has its own header). */
  bare?: boolean;
  /** Opening the conversation marks every unread message in it read (default). The Inbox turns this off: it marks single items. */
  autoRead?: boolean;
  /** Chat layout (like Slack): the header and the writing box stay in place and only the messages scroll. */
  fixed?: boolean;
  /** The Comments tab: only comments on steps, project parts and requirements, read only (replies are written on the step). */
  onlyComments?: boolean;
  /** Opened from Today or a notification: the entry to scroll to and flash, instead of the newest. */
  focus?: string;
}>();
const emit = defineEmits<{ changed: [] }>();

const thread = ref<InboxThreadResponse | null>(null);
const failed = ref(false);
const problem = ref('');
const busy = ref(false);
const draft = ref('');
const noteDraft = ref('');
const noting = ref(false);
const dividerId = ref<string | null>(null);
const listEnd = ref<HTMLElement | null>(null);
const root = ref<HTMLElement | null>(null);
// Set once you mark a single message unread: stops opening/polling from marking it read again.
const holdRead = ref(false);
const uid = Math.random().toString(36).slice(2, 8);

const items = computed<Item[]>(() => (thread.value?.items ?? []).filter((i) => (!props.onlyMessages || i.area === 'message' || i.area === 'note') && (!props.onlyComments || (i.area !== 'message' && i.area !== 'note'))));
const WHERE: Record<string, string> = { step: 'Step', deliverable: 'Project part', requirement: 'Requirement' };
const who = (i: Item) => (i.kind === 'client' ? i.authorName || 'Client' : i.kind === 'staff' ? site.ownerFirstName : 'Private note');

async function load(first = false) {
  try {
    const t = await adminApi.inboxThread(props.projectId);
    thread.value = t;
    failed.value = false;
    const unread = t.items.filter((i) => i.kind === 'client' && !i.read);
    if (!dividerId.value && unread.length) dividerId.value = unread[0]!.id;
    if (unread.length && !document.hidden && props.autoRead !== false && !holdRead.value) {
      // Reading it here is what marks it read. The divider stays where it was when the page opened.
      await adminApi.inboxRead(props.projectId, true).catch(() => undefined);
      emit('changed');
    }
    if (first) {
      await nextTick();
      if (props.focus && t.items.some((i) => i.id === props.focus)) {
        scrollToTarget(`entry-${props.focus}`);
      } else {
        const mark = root.value?.querySelector('.unread-divider') as HTMLElement | null | undefined;
        (mark ?? listEnd.value)?.scrollIntoView?.({ block: mark ? 'start' : 'end' });
      }
    }
  } catch {
    if (!thread.value) failed.value = true;
  }
}
onMounted(() => load(true));
usePolling(() => (busy.value ? undefined : load()));
watch(() => props.projectId, () => {
  thread.value = null;
  holdRead.value = false;
  dividerId.value = null;
  draft.value = noteDraft.value = problem.value = '';
  noting.value = false;
  void load(true);
});

async function run(fn: () => Promise<unknown>, failure: string) {
  busy.value = true;
  problem.value = '';
  try {
    await fn();
    return true;
  } catch (e) {
    problem.value = e instanceof ApiError && e.code === 'wrong_phase' ? PROBLEMS.wrongPhaseMessages : failure;
    return false;
  } finally {
    busy.value = false;
  }
}
async function send() {
  const text = draft.value.trim();
  if (!text) {
    problem.value = 'Write your reply first.';
    return;
  }
  if (await run(() => adminApi.addProjectComment(props.projectId, text), 'That reply did not send. Your text is still here, so you can try again.')) {
    draft.value = '';
    await load(true);
    emit('changed');
  }
}
async function saveNote() {
  const text = noteDraft.value.trim();
  if (!text) {
    problem.value = 'Write the note first.';
    return;
  }
  if (await run(() => adminApi.inboxNote(props.projectId, text), PROBLEMS.thatNoteDidNotSave)) {
    noteDraft.value = '';
    noting.value = false;
    await load(true);
  }
}
async function makeTask(i: Item) {
  if (await run(() => adminApi.inboxMakeTask(i.id), 'The task was not made. Please try again.')) await load();
}
const editingNote = ref('');
const noteEdit = ref('');
function startNote(i: Item) {
  editingNote.value = i.id;
  noteEdit.value = i.body;
}
async function saveNoteEdit(i: Item) {
  const text = noteEdit.value.trim();
  if (!text) {
    problem.value = 'A note cannot be empty. Use Delete to remove it.';
    return;
  }
  if (await run(() => adminApi.inboxEditNote(i.id, text), PROBLEMS.thatNoteDidNotSave)) {
    editingNote.value = '';
    await load();
  }
}
async function deleteNote(i: Item) {
  if (await run(() => adminApi.inboxDeleteNote(i.id), 'That note was not deleted. Please try again.')) await load();
}
async function setDone(done: boolean) {
  if (await run(() => adminApi.inboxDone(props.projectId, done), PROBLEMS.saveFailed)) {
    await load();
    emit('changed');
  }
}
async function markAllRead() {
  if (await run(() => adminApi.inboxRead(props.projectId, true), PROBLEMS.saveFailed)) {
    await load();
    emit('changed');
  }
}
async function toggleRead(i: Item) {
  const read = !i.read;
  holdRead.value = !read || holdRead.value;
  if (await run(() => adminApi.inboxItemState(i.id, { read }), PROBLEMS.saveFailed)) {
    await load();
    emit('changed');
  }
}
async function markUnread() {
  if (await run(() => adminApi.inboxRead(props.projectId, false), PROBLEMS.saveFailed)) {
    // Leave the page showing; the next open counts it as unread again.
    emit('changed');
  }
}
</script>

<template>
  <p v-if="failed" class="problem" role="alert">This conversation could not load just now. Please try again in a moment.</p>
  <p v-else-if="!thread" role="status">Loading…</p>
  <section v-else ref="root" class="inbox-thread" :class="{ fixed }" :aria-labelledby="`it-${uid}`">
    <header v-if="!bare" class="thread-head">
      <div>
        <h2 :id="`it-${uid}`">{{ thread.organizationName }}</h2>
        <p class="hint">{{ thread.projectName }}</p>
      </div>
      <div class="thread-actions flat-actions glass-track">
        <BaseButton v-if="autoRead === false" type="button" variant="secondary" icon="check" :disabled="busy" title="Mark every message in this conversation read" @click="markAllRead">Mark all read</BaseButton>
        <BaseButton type="button" variant="secondary" icon="bell" :disabled="busy" title="Show this conversation as unread again" @click="markUnread">Mark unread</BaseButton>
        <BaseButton v-if="!thread.done" type="button" variant="secondary" icon="check" :disabled="busy" title="Take it off your list until the client writes again" @click="setDone(true)">Mark done</BaseButton>
        <BaseButton v-else type="button" variant="secondary" icon="undo" :disabled="busy" @click="setDone(false)">Put back in my inbox</BaseButton>
      </div>
    </header>
    <h2 v-else :id="`it-${uid}`" class="sr-only">Conversation</h2>

    <div class="scroller">
    <p v-if="!items.length" class="hint">{{ onlyComments ? 'No comments yet.' : 'No messages yet.' }}</p>
    <ol class="entries" aria-live="off">
      <template v-for="i in items" :key="i.id">
        <li v-if="i.id === dividerId" class="unread-divider"><span>Unread</span></li>
        <li :id="`entry-${i.id}`" class="entry" :class="`k-${i.kind}`">
          <p class="entry-head">
            <strong>{{ who(i) }}</strong>
            <span v-if="i.kind === 'note'" class="tag tag-waiting">Private note: only your team sees this</span>
            <span v-else-if="i.area !== 'message'" class="where">{{ WHERE[i.area] }}<template v-if="i.context"> · {{ i.context }}</template></span>
            <time :datetime="i.createdAt">{{ formatDateTime(i.createdAt) }}</time>
          </p>
          <div class="entry-body">
          <form v-if="i.kind === 'note' && editingNote === i.id" class="reply-box" novalidate @submit.prevent="saveNoteEdit(i)">
            <label :for="`ne-${i.id}`" class="sr-only">Change the private note</label>
            <BaseTextarea :id="`ne-${i.id}`" v-model="noteEdit" rows="2" maxlength="4000" :disabled="busy"></BaseTextarea>
            <div class="row-actions">
              <BaseButton type="submit" icon="check" :disabled="busy">Save note</BaseButton>
              <BaseButton type="button" variant="secondary" icon="close" :disabled="busy" @click="editingNote = ''">Cancel</BaseButton>
            </div>
          </form>
          <p v-else class="text">{{ i.body }}</p>
          <p v-if="i.kind === 'note' && canWrite && editingNote !== i.id" class="entry-actions">
            <BaseButton type="button" variant="secondary" :disabled="busy" @click="startNote(i)" icon="pencil" icon-only title="Edit private note">Edit<span class="sr-only"> private note</span></BaseButton>
            <BaseButton type="button" variant="danger" icon="trash" :disabled="busy" @click="deleteNote(i)">Delete<span class="sr-only"> private note</span></BaseButton>
          </p>
          <p v-if="i.kind === 'client'" class="entry-actions">
            <BaseTooltip :text="i.read ? 'Mark unread' : 'Mark read'" side="top">
              <BaseButton type="button" variant="secondary" icon="bell" icon-only :disabled="busy" @click="toggleRead(i)">{{ i.read ? 'Mark unread' : 'Mark read' }} this {{ i.area === 'message' ? 'message' : 'comment' }}</BaseButton>
            </BaseTooltip>
            <router-link v-if="i.area !== 'message'" :to="placeLink({ organizationId: thread.organizationId, area: i.area, targetId: i.targetId })" class="task-link">Open in project<span class="sr-only"> where this comment was left</span></router-link>
            <template v-else-if="canWrite"><router-link v-if="i.taskId" :to="{ name: 'admin-today' }" class="task-link">Task is on Today</router-link>
            <BaseTooltip v-else text="Create task" side="top">
              <BaseButton type="button" variant="secondary" icon="plus" icon-only :disabled="busy" @click="makeTask(i)">Create task from this message</BaseButton>
            </BaseTooltip></template>
          </p>
          </div>
        </li>
      </template>
    </ol>
    <span ref="listEnd" aria-hidden="true"></span>
    </div>

    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>

    <form v-if="canWrite && !onlyComments" class="reply-box" novalidate @submit.prevent="send">
      <label :for="`reply-${uid}`" class="sr-only">Reply to the client</label>
      <BaseTextarea :id="`reply-${uid}`" v-model="draft" rows="3" maxlength="4000" placeholder="Write a reply…" :disabled="busy"></BaseTextarea>
      <div class="row-actions">
        <BaseButton type="submit" :disabled="busy" icon="send" icon-only title="Send reply">Send reply</BaseButton>
        <BaseButton v-if="!noting" type="button" variant="secondary" icon="pencil" :disabled="busy" @click="noting = true">Add private note</BaseButton>
      </div>
    </form>
    <form v-if="canWrite && !onlyComments && noting" class="reply-box note-form" novalidate @submit.prevent="saveNote">
      <label :for="`note-${uid}`">Private note <span class="hint">Only your team sees it. The client never does.</span></label>
      <BaseTextarea :id="`note-${uid}`" v-model="noteDraft" rows="2" maxlength="4000" :disabled="busy"></BaseTextarea>
      <div class="row-actions">
        <BaseButton type="submit" :disabled="busy">Save note</BaseButton>
        <BaseButton type="button" variant="secondary" :disabled="busy" @click="noting = false; noteDraft = ''">Cancel</BaseButton>
      </div>
    </form>
    <p v-if="onlyComments" class="hint">To reply to a comment, open its step on the client page.</p>
    <p v-else-if="!canWrite" class="hint">You can read this conversation. Replies and notes are written by the owner.</p>
  </section>
</template>

<style scoped>
/* A conversation, not a stack of boxes: the client's words sit on the left in a soft bubble, yours on the right,
   private notes in a warm bubble. No borders; colour and alignment say who wrote it. */
.thread-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 16px; align-items: flex-start; margin-bottom: 8px; }
.thread-head h2 { margin: 0; }
.thread-head .hint { margin: 2px 0 0; }
.thread-actions, .row-actions, .entry-actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0 0; }
.entries { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
.entry { display: grid; justify-items: start; min-width: 0; max-width: min(100%, 60rem); }
.entry-body { display: flex; align-items: center; gap: 4px 12px; min-width: 0; max-width: 100%; flex-wrap: wrap; }
.entry-body > .text { flex: 0 1 42rem; min-width: min(100%, 12rem); }
.entry-body > form { flex: 1 1 100%; }
.entry.k-staff { justify-self: end; justify-items: end; }
.entry-head { margin: 0 0 4px; padding: 0 6px; display: flex; flex-wrap: wrap; gap: 2px 10px; align-items: baseline; font-size: var(--text-caption); color: var(--muted); }
.entry-head strong { color: var(--ink); }
.entry-head time { color: var(--muted); }
.where { color: var(--muted); }
.text { margin: 0; padding: 10px 16px; white-space: pre-wrap; overflow-wrap: anywhere; color: var(--ink); background: var(--ground); border-radius: var(--radius-card) var(--radius-card) var(--radius-card) var(--radius-input); }
.k-staff .text { background: var(--sea-soft); border-radius: var(--radius-card) var(--radius-card) var(--radius-input) var(--radius-card); }
.k-note .text { background: var(--waiting-bg); border-radius: var(--radius-card); }
.entry-actions { margin: 0; padding: 0; flex: none; flex-direction: row; flex-wrap: nowrap; align-items: center; gap: 2px; }
.k-note .entry-actions { flex-direction: row; }
.entry-actions :deep(button) { margin-top: 0; min-height: 36px; border-color: transparent; background: transparent; }
.entry-actions :deep(button:hover:not(:disabled)) { background: var(--sea-soft); }
.unread-divider { display: flex; align-items: center; gap: 12px; font-size: var(--text-caption); font-weight: 700; color: var(--waiting-fg); }
.unread-divider::before, .unread-divider::after { content: ''; flex: 1; height: 1px; background: color-mix(in srgb, var(--waiting-fg) 35%, transparent); }
/* The reply box is one soft surface: the field fills it, the buttons sit under the text. */
.reply-box { display: block; margin-top: 18px; padding: 10px 12px 8px; border-radius: var(--radius-card); background: var(--ground); }
.reply-box :deep(textarea) { width: 100%; min-height: 72px; border: 0; background: transparent; resize: none; padding: 6px 8px; }
.reply-box :deep(textarea:focus-visible) { outline-offset: 0; border-radius: var(--radius-input); }
.reply-box .row-actions { margin: 4px 0 0; }
.reply-box .row-actions :deep(button) { margin-top: 0; }
.reply-box label { margin: 0 0 4px 8px; }
.note-form { background: var(--waiting-bg); }
.task-link { font-weight: 700; }
/* Chat layout: the pane has a set height; the header and the writing box stay put, the messages scroll between them. */
.inbox-thread.fixed { display: flex; flex-direction: column; height: min(72vh, 46rem); min-height: 24rem; }
.inbox-thread.fixed .thread-head { flex: none; padding-bottom: 8px; border-bottom: 1px solid var(--line); }
.inbox-thread.fixed .scroller { flex: 1; min-height: 0; overflow-y: auto; padding: 12px 4px; overscroll-behavior: contain; }
.inbox-thread.fixed .reply-box { flex: none; margin-top: 8px; }
.inbox-thread.fixed .reply-box :deep(textarea) { min-height: 56px; max-height: 9rem; }
.inbox-thread.fixed > .problem, .inbox-thread.fixed > .hint { flex: none; }
</style>
