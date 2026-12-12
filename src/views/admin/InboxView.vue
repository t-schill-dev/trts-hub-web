<script setup lang="ts">
// Inbox (staff): one row per client conversation, newest first, with the client, the project, the newest line and
// when. Tabs: All, Unread, Waiting on you (the newest message is the client's). Search looks at client, project and
// message text. Open a row to read and reply on the same page. What a client wrote in Messages, on a step, on a
// part of the project or on a requirement is all here. Team messages are not: they stay in Messages.
// The address holds the filters (?q=, ?status=) and the open conversation (?thread=), so a link or Back works.
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import InboxFilterRow, { type InboxStatus } from '../../components/InboxFilterRow.vue';
import InboxThread from '../../components/InboxThread.vue';
import { adminApi } from '../../lib/adminApi';
import { formatDateShort } from '../../lib/format';
import { usePolling } from '../../lib/usePolling';
import { useSession } from '../../stores/session';
import { useTeamUnread } from '../../stores/teamUnread';
import type { InboxListResponse } from '../../contract';

const route = useRoute();
const router = useRouter();
const session = useSession();
const team = useTeamUnread();

const one = (v: unknown) => (typeof v === 'string' ? v : '');
const q = computed(() => one(route.query.q));
const status = computed<InboxStatus>(() => (['unread', 'waiting'] as const).find((s) => s === one(route.query.status)) ?? 'all');
const open = computed(() => one(route.query.thread));
const list = ref<InboxListResponse | null>(null);
const problem = ref('');

function go(patch: Record<string, string>) {
  const query: Record<string, string> = { ...(q.value ? { q: q.value } : {}), ...(status.value !== 'all' ? { status: status.value } : {}), ...(open.value ? { thread: open.value } : {}), ...patch };
  for (const k of Object.keys(query)) if (!query[k] || (k === 'status' && query[k] === 'all')) delete query[k];
  return router.replace({ name: 'admin-inbox', query });
}
async function load() {
  try {
    list.value = await adminApi.inbox(status.value, q.value);
    problem.value = '';
  } catch {
    if (!list.value) problem.value = 'We could not load the inbox. Please reload the page.';
  }
}
onMounted(load);
usePolling(load);
watch([q, status], load);

/** The bell and the menu badge count the same unread messages; refresh them when something changes here. */
async function changed() {
  await Promise.all([load(), team.load()]);
}
const current = computed(() => list.value?.items.find((i) => i.projectId === open.value) ?? null);
const empty = computed(() => {
  if (q.value) return 'Nothing matches that search.';
  if (status.value === 'unread') return 'Nothing unread. You are all caught up.';
  if (status.value === 'waiting') return 'No one is waiting on you.';
  return 'Nothing here. When a client writes in Messages, a step, their project or a requirement, it shows up here.';
});
</script>

<template>
  <div class="record">
    <header class="page-head">
      <div>
        <h1>Inbox</h1>
        <p class="lead-line">What clients wrote, one row for each conversation. Open a row to read and reply here. Team messages are in Messages.</p>
      </div>
    </header>

    <InboxFilterRow :q="q" :status="status" :counts="list?.counts ?? null" @update:q="(v) => go({ q: v })" @update:status="(v) => go({ status: v })" />

    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-else-if="!list" role="status">Loading…</p>
    <div v-else class="inbox-layout" :class="{ reading: !!open }">
      <section class="panel inbox-list" aria-labelledby="inbox-list-h">
        <h2 id="inbox-list-h" class="sr-only">Conversations</h2>
        <p v-if="!list.items.length" class="hint">{{ empty }}</p>
        <ul v-else class="rows">
          <li v-for="i in list.items" :key="i.projectId">
            <a href="#" class="row" :class="{ unread: i.unread > 0, current: i.projectId === open }" :aria-current="i.projectId === open ? 'true' : undefined"
               @click.prevent="go({ thread: i.projectId })">
              <span class="dot" :class="{ new: i.unread > 0 }" aria-hidden="true"></span>
              <span class="row-main">
                <span class="row-top">
                  <strong class="who">{{ i.organizationName }}</strong>
                  <time class="when" :datetime="i.lastAt">{{ formatDateShort(i.lastAt) }}</time>
                </span>
                <span class="project">{{ i.projectName }}</span>
                <span class="snippet"><template v-if="!i.lastFromClient">You: </template>{{ i.snippet }}</span>
                <span v-if="i.unread" class="tag tag-waiting">{{ i.unread }} unread</span>
                <span v-else-if="i.lastFromClient" class="tag tag-waiting">Waiting on you</span>
              </span>
            </a>
          </li>
        </ul>
      </section>
      <section class="panel inbox-reading" aria-label="Conversation">
        <p v-if="!open" class="hint">Pick a conversation to read it and reply.</p>
        <template v-else>
          <p class="back"><a href="#" @click.prevent="go({ thread: '' })">Back to the list</a></p>
          <InboxThread :key="open" :project-id="open" :can-write="session.isOwner" @changed="changed" />
          <p v-if="!current && list" class="hint">This conversation is not on your list at the moment (done, or filtered out by the tab or search).</p>
        </template>
      </section>
    </div>
  </div>
</template>

<style scoped>
.inbox-layout { display: grid; grid-template-columns: minmax(280px, 380px) minmax(0, 1fr); gap: 16px; align-items: start; }
.rows { list-style: none; margin: 0; padding: 0; }
.row { display: flex; gap: 10px; padding: 10px 12px; border-bottom: 1px solid var(--row-line); text-decoration: none; color: var(--ink); min-height: 44px; }
.row:hover, .row.current { background: var(--sea-soft); }
.row.unread .who { font-weight: 700; }
.dot { flex: none; width: 10px; height: 10px; margin-top: 7px; border-radius: 999px; border: 1px solid var(--pebble); }
.dot.new { background: var(--waiting-fg); border-color: var(--waiting-fg); }
.row-main { display: grid; gap: 2px; min-width: 0; flex: 1; }
.row-top { display: flex; justify-content: space-between; gap: 8px; }
.when, .project { color: var(--muted); font-size: var(--text-caption); }
.snippet { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.row-main .tag { width: fit-content; }
.back { display: none; margin: 0 0 8px; }
@media (max-width: 899px) {
  .inbox-layout { grid-template-columns: minmax(0, 1fr); }
  .inbox-layout.reading .inbox-list { display: none; }
  .inbox-layout:not(.reading) .inbox-reading { display: none; }
  .back { display: block; }
}
</style>
