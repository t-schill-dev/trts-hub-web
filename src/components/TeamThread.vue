<script setup lang="ts">
// One team conversation: the shared team chat (no organizationId) or the
// comments on one contact's record. Staff only. The open thread checks for new
// messages every 15 seconds while the tab is visible, and opening it marks it read.
import { computed, nextTick, onMounted, ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import type { TeamMessage } from '../contract';
import { formatDateTime } from '../lib/format';
import { usePolling } from '../lib/usePolling';
import { useTeamUnread } from '../stores/teamUnread';

const props = defineProps<{ organizationId?: string; label: string }>();

const POLL_MS = 15_000;
const unread = useTeamUnread();
const messages = ref<TeamMessage[]>([]);
const previousReadAt = ref<string | null>(null);
const ready = ref(false);
const draft = ref('');
const busy = ref(false);
const problem = ref('');
const list = ref<HTMLElement | null>(null);
const fieldId = `team-${props.organizationId ?? 'chat'}`;

async function refresh() {
  try {
    const r = await adminApi.teamMessages(props.organizationId);
    const grew = r.messages.length !== messages.value.length;
    // The first load keeps the old read time so "New" can mark where unread starts.
    if (!ready.value) previousReadAt.value = r.previousReadAt;
    messages.value = r.messages;
    if (grew) {
      await nextTick();
      if (list.value) list.value.scrollTop = list.value.scrollHeight;
    }
    void unread.load();
  } catch (e) {
    if (!ready.value) problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load messages. Please reload.';
  }
  ready.value = true;
}
onMounted(refresh);
usePolling(() => {
  if (!busy.value) return refresh();
}, POLL_MS);

const firstNewId = computed(() => {
  if (!previousReadAt.value) return null;
  const since = new Date(previousReadAt.value).getTime();
  return messages.value.find((m) => !m.mine && new Date(m.createdAt).getTime() > since)?.id ?? null;
});
const who = (m: TeamMessage) => (m.mine ? 'You' : m.authorRole === 'owner' ? 'Owner' : 'Assistant');
const otherRoles = computed(() => unread.summary?.staff ?? []);

async function send() {
  const text = draft.value.trim();
  if (!text) return;
  busy.value = true;
  problem.value = '';
  try {
    await adminApi.teamPost(text, props.organizationId);
    draft.value = '';
    await refresh();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That message did not send. Your text is still here, so you can try again.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="team-thread" :aria-label="label">
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <ul v-if="messages.length" ref="list" class="comment-list team-list" aria-live="polite">
      <li v-for="m in messages" :key="m.id" class="comment" :class="{ mine: m.mine }">
        <p v-if="m.id === firstNewId" class="hint"><strong>New messages</strong></p>
        <span class="who">{{ who(m) }}</span>
        <span class="when">{{ formatDateTime(m.createdAt) }}</span>
        <span v-if="m.mentionsMe" class="tag tag-today">Mentions you</span>
        <p style="white-space: pre-wrap">{{ m.body }}</p>
      </li>
    </ul>
    <p v-else-if="ready" class="hint">No messages yet.</p>

    <form class="compose" novalidate @submit.prevent="send">
      <label :for="fieldId">Message</label>
      <textarea :id="fieldId" v-model="draft" rows="2" maxlength="4000" :disabled="busy"
        @keydown.enter.exact.prevent="send"></textarea>
      <p v-if="otherRoles.length" class="hint">
        Type {{ otherRoles.map((r) => `@${r}`).join(' or ') }} to mention them. Press Enter to send, Shift+Enter for a new line.
      </p>
      <button type="submit" :disabled="busy || !draft.trim()">Send</button>
    </form>
  </section>
</template>
