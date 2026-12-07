<script setup lang="ts">
import BaseTextarea from '../ui/BaseTextarea.vue';
import BaseButton from '../ui/BaseButton.vue';
// The project conversation: one running thread per project for questions that belong to no deliverable.
// Composer on top, then the cards (DiscussionThread). Refreshes quietly while the page is open.
import { computed, onMounted, ref, watch } from 'vue';
import { ApiError } from '../lib/api';
import { usePolling } from '../lib/usePolling';
import DiscussionThread from './DiscussionThread.vue';

type Comment = { id: string; authorKind: 'owner' | 'client'; authorName: string | null; body: string; createdAt: string };
const props = defineProps<{
  load: () => Promise<{ comments: Comment[] }>;
  post: (body: string) => Promise<{ comments: Comment[] }>;
  ownerName: string;
  /** Initial letter shown beside the composer. */
  initial: string;
  /** The assistant reads but does not write. */
  canWrite: boolean;
  label: string;
  /** Staff only: hide a client message from my own view. Shows a Delete on the client's messages. */
  remove?: (id: string) => Promise<unknown>;
}>();

const comments = ref<Comment[] | null>(null);
const failed = ref(false);
const draft = ref('');
const busy = ref(false);
const problem = ref('');

async function refresh() {
  try {
    comments.value = (await props.load()).comments;
    failed.value = false;
  } catch {
    if (!comments.value) failed.value = true;
  }
}
usePolling(() => {
  if (!busy.value) return refresh();
});
onMounted(refresh);

// The "write your message first" note goes away as soon as there is something to send.
watch(draft, () => (problem.value = ''));

async function send() {
  const text = draft.value.trim();
  problem.value = '';
  if (!text) {
    problem.value = 'Write your message first.';
    return;
  }
  busy.value = true;
  try {
    comments.value = (await props.post(text)).comments;
    draft.value = '';
  } catch (e) {
    problem.value = e instanceof ApiError && e.code === 'wrong_phase'
      ? 'This project is closed, so it takes no new messages.'
      : 'That message did not send. Your text is still here, so you can try again.';
  } finally {
    busy.value = false;
  }
}
async function removeOne(id: string) {
  problem.value = '';
  try {
    await props.remove!(id);
    await refresh();
  } catch {
    problem.value = 'That did not delete. Please try again.';
  }
}
// One round-shaped group so the thread shows it newest first, with no round divider.
const rounds = computed(() => [{ id: 'conversation', roundNo: 0, frozen: false, decision: null, comments: comments.value ?? [] }]);
const fieldId = `conv-${Math.random().toString(36).slice(2, 8)}`;
</script>

<template>
  <p v-if="failed" class="problem" role="alert">The conversation could not load just now. Please reload the page in a moment.</p>
  <p v-else-if="!comments" role="status">Loading…</p>
  <div v-else class="discussion conversation-panel">
    <form v-if="canWrite" class="composer" novalidate @submit.prevent="send">
      <span class="avatar me" aria-hidden="true">{{ initial }}</span>
      <div class="composer-body">
        <label :for="fieldId" class="sr-only">Write a message</label>
        <BaseTextarea :id="fieldId" v-model="draft" rows="2" maxlength="4000" placeholder="Write a message…" :disabled="busy"></BaseTextarea>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
        <div class="row-actions"><BaseButton type="submit" :disabled="busy" icon="send">Send message</BaseButton></div>
      </div>
    </form>
    <p v-if="!comments.length" class="hint">No messages yet.</p>
    <DiscussionThread :rounds="rounds" :owner-name="ownerName" :label="label" :removable="!!remove" @remove="removeOne" />
  </div>
</template>
