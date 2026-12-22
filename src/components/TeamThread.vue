<script setup lang="ts">
import BaseTextarea from '../ui/BaseTextarea.vue';
import BaseButton from '../ui/BaseButton.vue';
// One team conversation: a channel (channelId; none = General) or the
// comments on one contact's record. Staff only. The open thread checks for new
// messages every 15 seconds while the tab is visible, and opening it marks it read.
import { computed, nextTick, onMounted, ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import { REACTION_EMOJI, type ReactionEmoji, type TeamMessage } from '../contract';
import { formatDate, formatDateTime } from '../lib/format';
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
/** Shown under the compose box when Send is pressed with nothing written. */
const missing = ref('');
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
const pickerFor = ref<string | null>(null);
const roleWord = (r: string) => (r === 'owner' ? 'Owner' : 'Assistant');
async function react(m: TeamMessage, emoji: ReactionEmoji) {
  pickerFor.value = null;
  problem.value = '';
  try {
    await adminApi.teamReact(m.id, emoji);
    await refresh();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That reaction did not save. Please try again.';
  }
}
const reactionLabel = (r: TeamMessage['reactions'][number]) =>
  `${r.emoji} ${r.count} ${r.count === 1 ? 'reaction' : 'reactions'} from ${r.by.map(roleWord).join(' and ')}. ${r.mine ? 'Press to take yours off.' : 'Press to add yours.'}`;
const initial = (who: string) => who.slice(0, 1).toUpperCase();
const who = (m: TeamMessage) => (m.mine ? 'You' : m.authorRole === 'owner' ? 'Owner' : 'Assistant');

// Consecutive messages from the same person form one group, shown as one run of bubbles.
const groups = computed(() => {
  const out: {
    key: string; mine: boolean; who: string; firstAt: string; mentionsMe: boolean;
    newMarker: boolean; day: string | null; items: TeamMessage[];
  }[] = [];
  let lastDay = '';
  for (const m of messages.value) {
    const last = out[out.length - 1];
    const day = formatDate(m.createdAt);
    const sameAuthor = !!last && day === lastDay && last.items[0]?.authorEmail === m.authorEmail && last.mine === m.mine;
    if (sameAuthor) {
      last.items.push(m);
      last.mentionsMe = last.mentionsMe || m.mentionsMe;
      last.newMarker = last.newMarker || m.id === firstNewId.value;
    } else {
      out.push({
        key: m.id, mine: m.mine, who: who(m), firstAt: m.createdAt, mentionsMe: m.mentionsMe,
        newMarker: m.id === firstNewId.value, day: day !== lastDay ? day : null, items: [m],
      });
      lastDay = day;
    }
  }
  return out;
});
const otherRoles = computed(() => unread.summary?.staff ?? []);

async function send() {
  const text = draft.value.trim();
  problem.value = '';
  missing.value = '';
  if (!text) {
    missing.value = 'Write a message first.';
    document.getElementById(fieldId)?.focus();
    return;
  }
  busy.value = true;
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
      <li v-for="g in groups" :key="g.key" class="chat-group">
        <p v-if="g.day" class="chat-day"><span>{{ g.day }}</span></p>
        <p v-if="g.newMarker" class="chat-new"><span><strong>New messages</strong></span></p>
        <div class="msg">
          <span class="avatar" :class="{ mine: g.mine }" aria-hidden="true">{{ initial(g.who) }}</span>
          <div class="msg-body">
            <p class="chat-meta">
              <span class="author">{{ g.who }}</span>
              <span class="when">{{ formatDateTime(g.firstAt) }}</span>
              <span v-if="g.mentionsMe" class="tag tag-today">Mentions you</span>
            </p>
            <div v-for="m in g.items" :key="m.id" class="msg-line">
              <p class="msg-text">{{ m.body }}</p>
              <div class="reactions">
                <BaseButton v-for="r in m.reactions" :key="r.emoji" type="button" class="reaction" :class="{ mine: r.mine }"
                  :aria-pressed="r.mine" :aria-label="reactionLabel(r)" @click="react(m, r.emoji)">
                  <span aria-hidden="true">{{ r.emoji }}</span><span aria-hidden="true" class="n">{{ r.count }}</span>
                </BaseButton>
                <BaseButton type="button" class="reaction add" :aria-expanded="pickerFor === m.id" aria-label="Add a reaction"
                  @click="pickerFor = pickerFor === m.id ? null : m.id"><span aria-hidden="true">☺+</span></BaseButton>
                <span v-if="pickerFor === m.id" class="picker" role="group" aria-label="Choose a reaction">
                  <BaseButton v-for="e in REACTION_EMOJI" :key="e" type="button" class="reaction pick" :aria-label="`React with ${e}`" @click="react(m, e)">
                    <span aria-hidden="true">{{ e }}</span>
                  </BaseButton>
                </span>
              </div>
            </div>
          </div>
        </div>
      </li>
    </ol>
    <p v-else-if="ready" class="hint empty">No messages yet. Say hello below.</p>

    <form class="compose" novalidate @submit.prevent="send">
      <label :for="fieldId" class="sr-only">Message</label>
      <div class="compose-box">
        <BaseTextarea :id="fieldId" v-model="draft" rows="2" maxlength="4000" :disabled="busy" placeholder="Write a message"
          @keydown.enter.exact.prevent="send"></BaseTextarea>
        <BaseButton type="submit" class="send" :disabled="busy" icon="send" icon-only title="Send message">Send message</BaseButton>
      </div>
      <p v-if="missing" class="problem" role="alert">{{ missing }}</p>
      <p v-if="otherRoles.length" class="hint">
        Type {{ otherRoles.map((r) => `@${r}`).join(' or ') }} to mention them. Press Enter to send, Shift+Enter for a new line.
      </p>
    </form>
  </section>
</template>

<style scoped>
.team-thread { display: grid; gap: 0; min-width: 0; }
.chat { list-style: none; margin: 0; padding: 4px 0; display: grid; align-content: start; min-width: 0; max-height: 55vh; min-height: 120px; overflow-y: auto; }
.chat-group { display: grid; }
.chat-day, .chat-new { display: flex; align-items: center; gap: 10px; margin: 10px 0 4px; font-size: var(--text-caption); color: var(--muted); }
.chat-day::before, .chat-day::after, .chat-new::before, .chat-new::after { content: ''; flex: 1; border-top: 1px solid var(--line); }
.chat-day span { border: 1px solid var(--line); border-radius: 999px; padding: 2px 12px; background: var(--white); font-weight: 700; color: var(--ink); }
.chat-new { color: var(--accent); }
.chat-new::before, .chat-new::after { border-top-color: var(--accent); }
.msg { display: grid; grid-template-columns: 40px minmax(0, 1fr); gap: 10px; padding: 6px 8px; border-radius: var(--radius-input); }
.msg:hover { background: var(--warm-soft); }
.avatar {
  width: 40px; height: 40px; border-radius: var(--radius-input); display: grid; place-items: center; font-weight: 700;
  background: var(--sea); color: var(--navy-deep); font-size: var(--text-subtitle);
}
.avatar.mine { background: var(--navy); color: var(--white); }
.msg-body { min-width: 0; }
.chat-meta { margin: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; }
.chat-meta .author { font-weight: 700; color: var(--ink); }
.chat-meta .when { color: var(--muted); font-size: var(--text-caption); }
.msg-text { margin: 2px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.reactions { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 2px; }
.reaction {
  display: inline-flex; align-items: center; gap: 4px; min-height: 28px; padding: 0 8px; border-radius: 999px;
  background: var(--white); color: var(--ink); border: 1px solid var(--line); font-size: var(--text-caption); font-weight: 400;
}
.reaction:hover:not(:disabled) { background: var(--sea-soft); color: var(--ink); }
.reaction.mine { background: var(--sea-soft); border-color: var(--sea); color: var(--navy-deep); font-weight: 700; }
.reaction.add { color: var(--muted); border-color: var(--pebble); }
.reaction.pick { font-size: var(--text-subtitle); min-height: 36px; min-width: 36px; justify-content: center; border-color: transparent; }
.picker { display: inline-flex; flex-wrap: wrap; gap: 2px; padding: 2px 4px; border: 1px solid var(--line); border-radius: 999px; background: var(--white); }
.compose { display: grid; gap: 6px; margin-top: 10px; }
.compose-box { display: grid; border: 1px solid var(--navy-line); border-radius: 10px; background: var(--white); overflow: hidden; }
.compose-box:focus-within { outline: 3px solid var(--accent); outline-offset: 1px; }
.compose-box textarea { border: 0; border-radius: 0; width: 100%; resize: vertical; outline: none; box-shadow: none; }
.send { justify-self: end; margin: 0 8px 8px; padding: 6px 16px; min-height: 44px; }
.hint { color: var(--muted); font-size: var(--text-caption); margin: 0; }
.hint.empty { padding: 16px 8px; }
</style>
