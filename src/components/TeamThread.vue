<script setup lang="ts">
// One team conversation: a channel (channelId; none = General) or the
// comments on one contact's record. Staff only. The open thread checks for new
// messages every 15 seconds while the tab is visible, and opening it marks it read.
import { computed, nextTick, onMounted, ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import type { TeamMessage } from '../contract';
import { formatDateTime } from '../lib/format';
import { usePolling } from '../lib/usePolling';
import { useTeamUnread } from '../stores/teamUnread';

const props = defineProps<{ organizationId?: string; channelId?: string; label: string }>();

const POLL_MS = 15_000;
const unread = useTeamUnread();
const messages = ref<TeamMessage[]>([]);
const previousReadAt = ref<string | null>(null);
const ready = ref(false);
const draft = ref('');
const busy = ref(false);
const problem = ref('');
const list = ref<HTMLElement | null>(null);
const fieldId = `team-${props.organizationId ?? props.channelId ?? 'chat'}`;

async function refresh() {
  try {
    const r = await adminApi.teamMessages(props.organizationId, props.channelId);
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

// Consecutive messages from the same person form one group, shown as one run of bubbles.
const groups = computed(() => {
  const out: {
    key: string; mine: boolean; who: string; firstAt: string; mentionsMe: boolean;
    newMarker: boolean; items: TeamMessage[];
  }[] = [];
  for (const m of messages.value) {
    const last = out[out.length - 1];
    const sameAuthor = !!last && last.items[0]?.authorEmail === m.authorEmail && last.mine === m.mine;
    if (sameAuthor) {
      last.items.push(m);
      last.mentionsMe = last.mentionsMe || m.mentionsMe;
      last.newMarker = last.newMarker || m.id === firstNewId.value;
    } else {
      out.push({
        key: m.id, mine: m.mine, who: who(m), firstAt: m.createdAt, mentionsMe: m.mentionsMe,
        newMarker: m.id === firstNewId.value, items: [m],
      });
    }
  }
  return out;
});
const otherRoles = computed(() => unread.summary?.staff ?? []);

async function send() {
  const text = draft.value.trim();
  if (!text) return;
  busy.value = true;
  problem.value = '';
  try {
    await adminApi.teamPost(text, props.organizationId, props.channelId);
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
    <ol v-if="messages.length" ref="list" class="chat" aria-label="Messages" aria-live="polite">
      <li v-for="g in groups" :key="g.key" class="chat-group" :class="{ mine: g.mine }">
        <p v-if="g.newMarker" class="chat-new"><strong>New messages</strong></p>
        <p class="chat-meta">
          <span class="who">{{ g.who }}</span>
          <span class="when">{{ formatDateTime(g.firstAt) }}</span>
          <span v-if="g.mentionsMe" class="tag tag-today">Mentions you</span>
        </p>
        <p v-for="(m, i) in g.items" :key="m.id" class="bubble" :class="{ mine: g.mine, 'bubble-first': i === 0, 'bubble-last': i === g.items.length - 1 }">
          <span class="bubble-text">{{ m.body }}</span>
        </p>
      </li>
    </ol>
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

<style scoped>
.chat { list-style: none; margin: 0 0 12px; padding: 0; display: grid; gap: 10px; min-width: 0; }
.chat-group { display: grid; gap: 3px; max-width: 85%; justify-items: start; }
.chat-group.mine { justify-self: end; justify-items: end; }
.chat-new { margin: 0 0 4px; color: var(--accent); font-size: var(--text-caption); width: 100%; text-align: center; }
.chat-meta { margin: 0 4px; color: var(--muted); font-size: var(--text-caption); display: flex; flex-wrap: wrap; gap: 4px 8px; }
.chat-meta .who { font-weight: 700; color: var(--ink); }
.bubble {
  margin: 0; padding: 8px 12px; border-radius: 18px; background: var(--white); color: var(--ink);
  border: 1px solid var(--line); white-space: pre-wrap; overflow-wrap: anywhere; max-width: 100%;
}
.bubble.mine { background: var(--navy); color: var(--white); border-color: var(--navy); }
.bubble:not(.bubble-last) { border-bottom-left-radius: 6px; }
.bubble.mine:not(.bubble-last) { border-bottom-right-radius: 6px; border-bottom-left-radius: 18px; }
.bubble:not(.bubble-first) { border-top-left-radius: 6px; }
.bubble.mine:not(.bubble-first) { border-top-right-radius: 6px; border-top-left-radius: 18px; }
.compose { display: grid; gap: 8px; }
.compose label { margin: 0; }
.compose textarea { width: 100%; }
.hint { color: var(--muted); font-size: var(--text-caption); margin: 0; }
</style>
