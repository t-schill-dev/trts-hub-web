<script setup lang="ts">
// One comment thread on a step. The client sees it only when the owner has it
// on (the component renders nothing for a client while it is off). The owner
// always sees it and can switch it on or off for the step.
import { onMounted, ref } from 'vue';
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
const ready = ref(false);

async function refresh() {
  try {
    thread.value = await props.load();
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
  if (!text) return;
  busy.value = true;
  problem.value = '';
  try {
    thread.value = await props.post(text);
    draft.value = '';
  } catch {
    problem.value = 'That comment did not save. Your text is still here, so you can try again.';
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
  } catch {
    problem.value = 'That change did not save just now. Please try again.';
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
      <h3>Comments<template v-if="thread.comments.length"> ({{ thread.comments.length }})</template></h3>
      <label v-if="ownerMode && setEnabled" class="switch">
        <input type="checkbox" :checked="thread.enabled" :disabled="busy" @change="toggle" />
        Comments on this step
      </label>
    </div>

    <p v-if="ownerMode && !thread.enabled" class="hint">
      Off: the client does not see this thread. Your comments are kept.
    </p>

    <ul v-if="thread.comments.length" class="comment-list">
      <li v-for="c in thread.comments" :key="c.id" class="comment">
        <span class="who">{{ who(c) }}</span>
        <span class="when">{{ formatDateTime(c.createdAt) }}</span>
        <p>{{ c.body }}</p>
      </li>
    </ul>
    <p v-else class="hint">No comments yet.</p>

    <form v-if="thread.enabled || ownerMode" class="compose" novalidate @submit.prevent="send">
      <label :for="`comment-${stepTitle.replace(/\W+/g, '-')}`">Add a comment</label>
      <textarea
        :id="`comment-${stepTitle.replace(/\W+/g, '-')}`"
        v-model="draft"
        maxlength="2000"
        :disabled="busy"
      ></textarea>
      <div class="actions">
        <p class="hint">
          {{ ownerMode ? 'Visible to the client on this step.' : 'Comments can’t approve or sign off this step.' }}
        </p>
        <button type="submit" class="main-button" :disabled="busy || !draft.trim()">Post comment</button>
      </div>
    </form>

    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  </section>
</template>

<style scoped>
.comment-thread { margin-top: 14px; border-top: 1px solid var(--line, #d9d3c5); padding-top: 12px; min-width: 0; }
.comment-head { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
.comment-head h3 { font-size: .95rem; margin: 0; }
.switch { display: flex; align-items: center; gap: 8px; font-size: .9rem; }
.switch input { width: auto; min-height: auto; margin: 0; }
.comment-list { list-style: none; padding: 0; margin: 10px 0; display: grid; gap: 8px; }
.comment { padding: 10px 12px; border-radius: 8px; background: var(--bg, #f4f1ea); }
.comment .who { font-weight: 700; font-size: .9rem; }
.comment .when { color: var(--muted, #5b6573); font-size: .85rem; margin-left: 6px; }
.comment p { margin: 4px 0 0; overflow-wrap: anywhere; }
.compose { display: grid; gap: 8px; margin-top: 10px; }
.compose textarea { width: 100%; min-height: 72px; }
.actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; }
.hint { color: var(--muted, #5b6573); font-size: .85rem; margin: 0; }
</style>
