<script setup lang="ts">
import ProblemNote from './ProblemNote.vue';
import { describe } from '../lib/problems';
import BaseTextarea from '../ui/BaseTextarea.vue';
import BaseButton from '../ui/BaseButton.vue';
// One comment thread on a step. The client sees it only when the owner has it
// on (the component renders nothing for a client while it is off). The owner
// always sees it and can switch it on or off for the step.
import { nextTick, onMounted, ref } from 'vue';
import { formatDateTime } from '../lib/format';
import { usePolling } from '../lib/usePolling';

export interface Comment {
  id: string;
  authorKind: 'owner' | 'client';
  authorName: string | null;
  mine: boolean;
  body: string;
  createdAt: string;
}
export interface Thread {
  enabled: boolean;
  comments: Comment[];
}

const props = defineProps<{
  stepTitle: string;
  ownerMode: boolean;
  ownerName?: string;
  load: () => Promise<Thread>;
  post: (body: string) => Promise<Thread>;
  setEnabled?: (enabled: boolean) => Promise<unknown>;
}>();

const thread = ref<Thread | null>(null);
const draft = ref('');
const busy = ref(false);
const problem = ref('');
const helpNote = ref(false);
const ready = ref(false);
// The form stays folded until someone asks for it, so a long step list stays short.
// Folding it keeps the draft, so nothing typed is lost.
const composing = ref(false);
/** Every thread starts folded behind one "Comments (n)" control. A client's opens by itself when the
 *  newest comment is from the other side (new to them), or when they open it. */
const open = ref(false);
let seen = 0;
const field = ref<HTMLTextAreaElement | null>(null);
const opener = ref<{ focus: () => void } | null>(null);
const fieldId = `comment-${props.stepTitle.replace(/\W+/g, '-')}`;

async function openCompose() {
  composing.value = true;
  await nextTick();
  field.value?.focus();
}
async function closeCompose() {
  composing.value = false;
  await nextTick();
  opener.value?.focus();
}

async function refresh() {
  try {
    thread.value = await props.load();
    const list = thread.value.comments;
    if (!props.ownerMode && list.length > seen && !list[list.length - 1]!.mine) open.value = true;
    seen = list.length;
  } catch {
    // Keep what is already shown if a background refresh fails. A thread that never loads stays hidden.
    if (!ready.value) thread.value = null;
  }
  ready.value = true;
}
// New comments and the owner's on/off switch show up without a reload.
// Skip a tick while a send or toggle is in progress, so the thread isn't swapped under it.
usePolling(() => {
  if (!busy.value) return refresh();
});

async function send() {
  const text = draft.value.trim();
  problem.value = '';
  if (!text) {
    problem.value = 'Write your comment first.';
    helpNote.value = false;
    field.value?.focus();
    return;
  }
  busy.value = true;
  try {
    thread.value = await props.post(text);
    draft.value = '';
    await closeCompose();
  } catch (e) {
    const r = describe(e, 'That comment did not save. Your text is still here, so you can try again.');
    problem.value = r.text;
    helpNote.value = r.help && !props.ownerMode;
  } finally {
    busy.value = false;
  }
}

async function toggle(event: Event) {
  if (!props.setEnabled) return;
  const enabled = (event.target as HTMLInputElement).checked;
  busy.value = true;
  problem.value = '';
  try {
    await props.setEnabled(enabled);
    await refresh();
  } catch (e) {
    const r = describe(e, 'That change did not save just now. Please try again.');
    problem.value = r.text;
    helpNote.value = r.help && !props.ownerMode;
    await refresh();
  } finally {
    busy.value = false;
  }
}

function who(c: Comment) {
  if (c.mine) return 'You';
  return c.authorKind === 'owner' ? props.ownerName || 'Owner' : c.authorName || 'Client';
}

onMounted(refresh);
</script>

<template>
  <section
    v-if="ready && thread && (thread.enabled || ownerMode)"
    class="comment-thread"
    :aria-label="`Comments on ${stepTitle}`"
  >
    <div class="comment-head">
      <h3 v-if="ownerMode">Comments<template v-if="thread.comments.length"> ({{ thread.comments.length }})</template></h3>
      <h3 v-else>
        <BaseButton type="button" variant="secondary" class="client-fold" :aria-expanded="open" @click="open = !open">
          Comments ({{ thread.comments.length }})<span class="sr-only"> on {{ stepTitle }}</span>
        </BaseButton>
      </h3>
      <BaseButton v-if="ownerMode" type="button" variant="link" class="fold" :aria-expanded="open" @click="open = !open">
        {{ open ? 'Hide' : thread.comments.length ? 'Show' : 'Open' }}<span class="sr-only"> comments on {{ stepTitle }}</span>
      </BaseButton>
      <span v-if="ownerMode && !open && !thread.enabled" class="hint">Off for the client</span>
      <label v-if="ownerMode && setEnabled && open" class="switch">
        <input type="checkbox" :checked="thread.enabled" :disabled="busy" @change="toggle" />
        Comments on this step
      </label>
    </div>

    <p v-if="ownerMode && !thread.enabled && open" class="hint">
      Off: the client does not see this thread. Your comments are kept.
    </p>
    <template v-if="open">

    <ul v-if="thread.comments.length" class="comment-list">
      <li v-for="c in thread.comments" :key="c.id" class="comment">
        <span class="c-who">{{ who(c) }}</span>
        <span class="when">{{ formatDateTime(c.createdAt) }}</span>
        <p>{{ c.body }}</p>
      </li>
    </ul>
    <p v-else class="hint">No comments yet.</p>

    <template v-if="thread.enabled || ownerMode">
      <BaseButton
        v-if="!composing"
        ref="opener"
        type="button" variant="secondary" class="add-comment"
        :aria-controls="fieldId"
        aria-expanded="false"
        @click="openCompose"
       icon="plus">
        Comment<span class="sr-only"> on {{ stepTitle }}</span>
      </BaseButton>
      <form v-else class="compose" novalidate @submit.prevent="send" @keydown.esc="closeCompose">
        <label :for="fieldId">Comment</label>
        <BaseTextarea :id="fieldId" ref="field" v-model="draft" maxlength="2000" :disabled="busy"></BaseTextarea>
        <p class="hint">
          {{ ownerMode ? 'Visible to the client on this step.' : 'Comments can’t approve or sign off this step.' }}
        </p>
        <div class="actions">
          <BaseButton type="submit" class="main-button" :disabled="busy" icon="send">Post comment</BaseButton>
          <BaseButton type="button" variant="secondary" :disabled="busy" @click="closeCompose" icon="close">Cancel</BaseButton>
        </div>
      </form>
    </template>

    </template>
    <ProblemNote :text="problem" :help="helpNote" />
  </section>
</template>

<style scoped>
.comment-thread { margin-top: 14px; border-top: 1px solid var(--line); padding-top: 12px; min-width: 0; }
.comment-head { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
.comment-head h3 { font-size: var(--text-ui); margin: 0; }
.client-fold { margin: 0; min-height: 44px; }
.comment-head .fold { margin: 0 auto 0 0; padding: .25rem 0; min-height: 0; font-size: var(--text-caption); }
.switch { display: flex; align-items: center; gap: 8px; font-size: var(--text-caption); }
.switch input { width: auto; min-height: auto; margin: 0; }
.comment-list { list-style: none; padding: 0; margin: 10px 0; display: grid; gap: 8px; }
.comment { padding: 10px 12px; border-radius: var(--radius-nav); background: var(--ground); }
.comment .c-who { font-weight: 700; font-size: var(--text-caption); }
.comment .when { color: var(--muted); font-size: var(--text-caption); margin-left: 6px; }
.comment p { margin: 4px 0 0; overflow-wrap: anywhere; }
.compose { display: grid; gap: 8px; margin-top: 10px; }
.compose label { margin: 0; }
.comment-thread .add-comment { margin-top: 4px; }
.compose textarea { width: 100%; min-height: 72px; }
.actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.comment-thread .compose .actions button { margin-top: 0; }
.hint { color: var(--muted); font-size: var(--text-caption); margin: 0; }
</style>
