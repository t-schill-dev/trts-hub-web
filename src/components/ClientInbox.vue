<script setup lang="ts">
import BaseTextarea from '../ui/BaseTextarea.vue';
import BaseButton from '../ui/BaseButton.vue';
// Client messages: everything the client team wrote, in one list. They write in four places (Messages, a step,
// a part of the project, a requirement); each stays where it was written, and this list gathers them. Open a
// client to read the whole conversation and reply. Replies go to the project's Messages, which the client sees.
// The owner and the assistant can both reply. "Unread" is each person's own.
import { computed, nextTick, onMounted, ref } from 'vue';
import { adminApi, explain, formatDateTime } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import type { ClientInboxThreadResponse } from '../contract';
import { useTeamUnread } from '../stores/teamUnread';

type Area = ClientInboxThreadResponse['comments'][number]['area'];
const unread = useTeamUnread();
const clients = computed(() => unread.inbox?.clients ?? []);
const openId = ref<string | null>(null);
const thread = ref<ClientInboxThreadResponse | null>(null);
const reply = ref('');
const problem = ref('');
const busy = ref(false);

const WHERE: Record<Area, string> = { message: 'Messages', step: 'Getting started', deliverable: 'Project', requirement: 'Requirements' };
const TAB: Record<Area, string | undefined> = { message: undefined, step: 'start', deliverable: 'project', requirement: 'requirements' };
const where = (a: Area, ctx: string | null) => (ctx ? `${WHERE[a]}: ${ctx}` : WHERE[a]);

onMounted(() => unread.load());

async function open(id: string) {
  problem.value = '';
  openId.value = id;
  thread.value = null;
  try {
    thread.value = await adminApi.clientInboxThread(id);
    await adminApi.clientInboxSeen(id);
    await unread.load();
    await nextTick();
    document.getElementById('inbox-thread-h')?.focus();
  } catch (e) {
    problem.value = explain(e instanceof ApiError ? e.code : 'unknown');
  }
}
function close() {
  openId.value = null;
  thread.value = null;
}
async function send() {
  const t = thread.value;
  if (!t?.projectId) return;
  if (!reply.value.trim()) return void (problem.value = 'Write your reply first.');
  busy.value = true;
  problem.value = '';
  try {
    await adminApi.addProjectComment(t.projectId, reply.value.trim());
    reply.value = '';
    thread.value = await adminApi.clientInboxThread(t.organizationId);
    await adminApi.clientInboxSeen(t.organizationId);
    await unread.load();
  } catch (e) {
    problem.value = explain(e instanceof ApiError ? e.code : 'unknown');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="panel" aria-labelledby="inbox-h">
    <h2 id="inbox-h">
      Client messages
      <span v-if="unread.clientTotal" class="tag tag-today">{{ unread.clientTotal }} unread</span>
    </h2>

    <template v-if="!openId">
      <p class="hint">What clients wrote in Messages, in a step, on a part of their project or in a requirement. Open one to read it and reply.</p>
      <p v-if="!unread.inbox" role="status">Loading…</p>
      <p v-else-if="!clients.length">No client messages in the last 30 days.</p>
      <div v-else class="table-wrap">
        <table class="stack-table inbox-table">
          <thead><tr><th scope="col">Client</th><th scope="col">Where</th><th scope="col">Message</th><th scope="col">When</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>
            <tr v-for="c in clients" :key="c.organizationId">
              <th scope="row" data-label="Client" class="inbox-name">{{ c.name }}</th>
              <td data-label="Where"><template v-if="c.last">{{ c.last.authorName ? `${c.last.authorName}, ` : '' }}{{ where(c.last.area, c.last.context) }}</template></td>
              <td data-label="Message" class="inbox-line">{{ c.last?.body }}</td>
              <td data-label="When">{{ formatDateTime(c.lastAt) }}</td>
              <td data-label="Status"><span class="tag" :class="c.unread ? 'tag-today' : 'tag-later'">{{ c.unread ? `${c.unread} unread` : 'Read' }}</span></td>
              <td data-label="Actions" class="inbox-actions"><BaseButton type="button" variant="secondary" class="compact inbox-open" @click="open(c.organizationId)" icon="external">Open<span class="sr-only"> messages from {{ c.name }}</span></BaseButton></td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <template v-else>
      <p class="back"><BaseButton type="button" class="link-button" @click="close"icon="arrowLeft">Back to all client messages</BaseButton></p>
      <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      <p v-if="!thread && !problem" role="status">Loading…</p>
      <template v-if="thread">
        <h3 id="inbox-thread-h" tabindex="-1">{{ thread.name }}</h3>
        <p class="hint">
          <router-link :to="{ name: 'admin-client', params: { id: thread.organizationId } }">Open the client page</router-link>
        </p>
        <ol class="inbox-thread" aria-label="Conversation, oldest first">
          <li v-for="m in thread.comments" :key="m.id" :class="{ 'from-client': m.fromClient }">
            <p class="inbox-meta">
              <strong>{{ m.fromClient ? (m.authorName ?? 'Client') : 'You or your assistant' }}</strong>
              <span class="hint"> in </span>
              <router-link v-if="TAB[m.area]" :to="{ name: 'admin-client', params: { id: thread.organizationId }, query: { tab: TAB[m.area] } }">{{ where(m.area, m.context) }}</router-link>
              <span v-else>{{ where(m.area, m.context) }}</span>
              <span class="hint">, {{ formatDateTime(m.createdAt) }}</span>
            </p>
            <p class="inbox-body">{{ m.body }}</p>
          </li>
        </ol>
        <form v-if="thread.projectId" class="inbox-reply" novalidate @submit.prevent="send">
          <label for="inbox-reply">Reply in Messages (the client sees this)</label>
          <BaseTextarea id="inbox-reply" v-model="reply" rows="3" maxlength="4000" />
          <div class="row-actions"><BaseButton type="submit" :disabled="busy" icon="send">Send reply</BaseButton></div>
        </form>
        <p v-else class="hint">This client has no open project, so there is nowhere to reply. Start a project from the client page first.</p>
      </template>
    </template>
  </section>
</template>

<style scoped>
.link-button { background: none; border: 0; padding: 0; color: var(--ink); text-decoration: underline; cursor: pointer; font: inherit; }
.inbox-table th[scope='row'] { text-align: left; font-weight: 700; }
.inbox-actions { white-space: nowrap; }
.inbox-line { max-width: 28rem; }
.inbox-thread { list-style: none; margin: 1rem 0; padding: 0; display: grid; gap: .75rem; }
.inbox-thread li { padding: .75rem 1rem; border: 1px solid var(--row-line); border-radius: var(--radius-panel); background: var(--white); }
.inbox-thread li.from-client { background: var(--sand-bg); border-color: var(--sand-edge); }
.inbox-meta { margin: 0 0 .25rem; }
.inbox-body { margin: 0; white-space: pre-wrap; }
.inbox-reply textarea { width: 100%; }
#inbox-thread-h:focus { outline: none; }
</style>
