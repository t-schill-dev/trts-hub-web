<script setup lang="ts">
// Inbox (staff): a compact table of single items, newest first. Each comment, message and task is its own row with
// its own read mark and done mark for you. Views: All, Comments (what a client wrote on a step, a project part or a
// requirement), Messages (the project's Messages) and Tasks (made from a message). Filters: Open, Unread, Waiting on
// you (a client item with no reply after it), Done. Open a row to read and reply on the same page; opening it marks
// that item read. Tasks made from a message can be edited here by the owner. Team messages stay in Messages.
// The address holds the view, filter and search (?tab=, ?filter=, ?q=) and the open conversation (?thread=).
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BaseButton from '../../ui/BaseButton.vue';
import BaseInput from '../../ui/BaseInput.vue';
import InboxFilterRow from '../../components/InboxFilterRow.vue';
import InboxThread from '../../components/InboxThread.vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import { formatCalendarShort, formatDateShort } from '../../lib/format';
import { usePolling } from '../../lib/usePolling';
import { useSession } from '../../stores/session';
import { useTeamUnread } from '../../stores/teamUnread';
import SortTh from '../../components/SortTh.vue';
import { compareValues, useColumnSort } from '../../lib/useColumnSort';
import type { InboxItemsFilter, InboxItemsResponse, InboxItemsTab } from '../../contract';

type Item = InboxItemsResponse['items'][number];
const TABS: InboxItemsTab[] = ['all', 'comments', 'messages', 'tasks'];
const FILTERS: InboxItemsFilter[] = ['open', 'unread', 'waiting', 'done'];
const KIND: Record<Item['kind'], string> = { comment: 'Comment', message: 'Message', task: 'Task' };

const route = useRoute();
const router = useRouter();
const session = useSession();
const team = useTeamUnread();

const one = (v: unknown) => (typeof v === 'string' ? v : '');
const sort = useColumnSort<'type' | 'client' | 'about' | 'text' | 'when'>();
type InboxRow = InboxItemsResponse['items'][number];
const sortedItems = computed<InboxRow[]>(() => {
  const items = list.value?.items ?? [];
  const k = sort.key.value;
  if (!k) return items;
  const val = (i: InboxRow) => (k === 'type' ? KIND[i.kind] : k === 'client' ? i.organizationName : k === 'about' ? i.projectName : k === 'text' ? i.body : Date.parse(i.createdAt));
  return items.map((i, n) => ({ i, n })).sort((a, b) => compareValues(val(a.i), val(b.i), sort.dir.value) || a.n - b.n).map((x) => x.i);
});
const q = computed(() => one(route.query.q));
const tab = computed<InboxItemsTab>(() => TABS.find((t) => t === one(route.query.tab)) ?? 'all');
const filter = computed<InboxItemsFilter>(() => FILTERS.find((f) => f === one(route.query.filter)) ?? 'open');
const open = computed(() => one(route.query.thread));
const list = ref<InboxItemsResponse | null>(null);
const problem = ref('');
const notice = ref('');
const busyId = ref('');
const editing = ref('');
const editTitle = ref('');
const editDue = ref('');

function go(patch: Record<string, string>) {
  const query: Record<string, string> = {
    ...(q.value ? { q: q.value } : {}), ...(tab.value !== 'all' ? { tab: tab.value } : {}), ...(filter.value !== 'open' ? { filter: filter.value } : {}),
    ...(open.value ? { thread: open.value } : {}), ...patch,
  };
  for (const k of Object.keys(query)) if (!query[k] || (k === 'tab' && query[k] === 'all') || (k === 'filter' && query[k] === 'open')) delete query[k];
  return router.replace({ name: 'admin-inbox', query });
}
async function load() {
  try {
    list.value = await adminApi.inboxItems(tab.value, filter.value, q.value);
    problem.value = '';
  } catch {
    if (!list.value) problem.value = 'We could not load the client inbox. Please reload the page.';
  }
}
onMounted(load);
usePolling(() => (busyId.value ? undefined : load()));
watch([q, tab, filter], load);

/** The bell and the menu badge count the same unread messages; refresh them when something changes here. */
async function changed() {
  await Promise.all([load(), team.load()]);
}
const empty = computed(() => {
  if (q.value) return 'Nothing matches that search.';
  if (filter.value === 'unread') return 'Nothing unread. You are all caught up.';
  if (filter.value === 'waiting') return 'No one is waiting on you.';
  if (filter.value === 'done') return 'Nothing is marked done.';
  if (tab.value === 'tasks') return 'No tasks from messages. Use Create task on a client message to add one.';
  return 'Nothing here. When a client writes in Messages, a step, their project or a requirement, it shows up here.';
});
const canWrite = computed(() => session.isOwner);

async function mark(i: Item, state: { read?: boolean; done?: boolean }) {
  busyId.value = i.id;
  notice.value = '';
  try {
    await adminApi.inboxItemState(i.id, state);
    await changed();
  } catch (e) {
    notice.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please try again.';
  } finally {
    busyId.value = '';
  }
}
/** Open the conversation. The item you opened counts as read. */
async function openRow(i: Item) {
  if (!i.read) await adminApi.inboxItemState(i.id, { read: true }).catch(() => undefined);
  await go({ thread: i.projectId });
  void changed();
}

function startEdit(i: Item) {
  editing.value = i.id;
  editTitle.value = i.body;
  editDue.value = i.dueOn ?? '';
}
async function saveEdit(i: Item) {
  const title = editTitle.value.trim();
  if (!title) return void (notice.value = 'A task needs a title.');
  busyId.value = i.id;
  notice.value = '';
  try {
    await adminApi.inboxUpdateTask(i.id, { title, dueOn: editDue.value || null });
    editing.value = '';
    await changed();
  } catch (e) {
    notice.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please try again.';
  } finally {
    busyId.value = '';
  }
}
const dueText = (d: string) => formatCalendarShort(d);
</script>

<template>
  <div class="record">
    <header class="page-head">
      <div>
        <h1>Client inbox</h1>
        <p class="lead-line">What clients wrote in the portal, one row for each comment, message and task, newest first. Each row has its own read and done mark. Open one to chat with the client. Emails are in Email, and team messages are in Messages.</p>
      </div>
    </header>

    <template v-if="!open">
      <InboxFilterRow :q="q" :tab="tab" :filter="filter" :tab-counts="list?.tabs ?? null" :filter-counts="list?.filters ?? null"
        @update:q="(v) => go({ q: v })" @update:tab="(v) => go({ tab: v })" @update:filter="(v) => go({ filter: v })" />
      <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      <p v-if="notice" class="problem" role="alert">{{ notice }}</p>
      <p v-if="!list && !problem" role="status">Loading…</p>
      <template v-else-if="list">
        <p v-if="!list.items.length" class="hint">{{ empty }}</p>
        <div v-else class="data-wrap">
          <table class="data-table inbox-table">
            <caption class="sr-only">Inbox items, newest first. Select a client to read the conversation.</caption>
            <thead>
              <tr>
                <th scope="col" class="shrink"><span class="sr-only">Read</span></th>
                <SortTh label="Type" :sorted="sort.ariaSort('type')" @sort="sort.click('type')" />
                <SortTh label="Client" :sorted="sort.ariaSort('client')" @sort="sort.click('client')" />
                <SortTh label="About" :sorted="sort.ariaSort('about')" @sort="sort.click('about')" />
                <SortTh label="Text" :sorted="sort.ariaSort('text')" @sort="sort.click('text')" />
                <SortTh label="When" :sorted="sort.ariaSort('when')" @sort="sort.click('when', 'desc')" />
                <th scope="col" class="shrink">Done</th>
                <th v-if="canWrite" scope="col" class="shrink"><span class="sr-only">Edit</span></th>
              </tr>
            </thead>
            <tbody>
              <template v-for="i in sortedItems" :key="i.id">
                <tr class="row-link" :class="{ 'is-unread': !i.read && !i.done, 'is-muted': i.done }" @click="openRow(i)">
                  <td class="shrink" @click.stop>
                    <button type="button" class="read-toggle" :class="{ new: !i.read }" :disabled="busyId === i.id" :aria-pressed="!i.read" @click="mark(i, { read: !i.read })">
                      <span class="dot" aria-hidden="true"></span>
                      <span class="sr-only">{{ i.read ? 'Read. Mark as unread' : 'Unread. Mark as read' }}: {{ i.organizationName }}</span>
                    </button>
                  </td>
                  <td>{{ KIND[i.kind] }}</td>
                  <th scope="row">
                    <a class="name-link" href="#" @click.prevent.stop="openRow(i)">{{ i.organizationName }}</a>
                    <span v-if="i.waiting" class="tag tag-waiting wait-tag">Waiting on you</span>
                  </th>
                  <td class="cell-sub">{{ i.kind === 'comment' && i.context ? `${i.context} · ` : '' }}{{ i.projectName }}</td>
                  <td class="text-cell">{{ i.body }}<span v-if="i.kind === 'task' && i.dueOn" class="cell-sub"> · Due {{ dueText(i.dueOn) }}</span></td>
                  <td><time :datetime="i.createdAt">{{ formatDateShort(i.createdAt) }}</time></td>
                  <td class="shrink" @click.stop>
                    <input :id="`done-${i.id}`" type="checkbox" :checked="i.done" :disabled="busyId === i.id || (i.kind === 'task' && !canWrite)" @change="mark(i, { done: ($event.target as HTMLInputElement).checked })" />
                    <label :for="`done-${i.id}`" class="sr-only">Done: {{ i.organizationName }}, {{ i.body.slice(0, 40) }}</label>
                  </td>
                  <td v-if="canWrite" class="shrink" @click.stop>
                    <BaseButton v-if="i.kind === 'task'" type="button" variant="secondary" :aria-expanded="editing === i.id" @click="editing === i.id ? (editing = '') : startEdit(i)" icon="pencil" icon-only :title="`Edit task for ${i.organizationName}`">Edit<span class="sr-only"> task for {{ i.organizationName }}</span></BaseButton>
                  </td>
                </tr>
                <tr v-if="editing === i.id" class="edit-row">
                  <td :colspan="canWrite ? 8 : 7">
                    <form class="task-edit" novalidate @submit.prevent="saveEdit(i)">
                      <div class="field"><label :for="`t-title-${i.id}`">Task</label><BaseInput :id="`t-title-${i.id}`" v-model="editTitle" maxlength="300" /></div>
                      <div class="field"><label :for="`t-due-${i.id}`">Due date</label><BaseInput :id="`t-due-${i.id}`" v-model="editDue" type="date" /></div>
                      <BaseButton type="submit" icon="check" :disabled="busyId === i.id">Save task</BaseButton>
                      <BaseButton type="button" variant="secondary" icon="close" @click="editing = ''">Cancel</BaseButton>
                    </form>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
        <p v-if="list.items.length >= 200" class="hint">Showing the newest 200. Narrow it with a view, a filter or the search.</p>
      </template>
    </template>

    <section v-else class="panel inbox-reading" aria-label="Conversation">
      <p class="back"><a href="#" @click.prevent="go({ thread: '' }); changed()">&larr; Back to the list</a></p>
      <InboxThread :key="open" :project-id="open" :can-write="session.isOwner" :auto-read="false" fixed @changed="changed" />
    </section>
  </div>
</template>

<style scoped>
.read-toggle { margin: 0; min-height: 28px; width: 28px; padding: 0; background: none; border: 0; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
.read-toggle:hover:not(:disabled) { background: none; }
@media (pointer: coarse) { .read-toggle { min-height: 44px; width: 44px; } }
.dot { width: 10px; height: 10px; border-radius: 999px; border: 1px solid var(--pebble); }
.read-toggle.new .dot { background: var(--waiting-fg); border-color: var(--waiting-fg); }
.text-cell { max-width: 32rem; }
.wait-tag { margin-left: .5rem; }
.data-table :deep(.edit-row > td) { white-space: normal; max-width: none; overflow: visible; height: auto; background: var(--ground); padding: .75rem 1rem; }
.task-edit { display: flex; flex-wrap: wrap; gap: .5rem 1rem; align-items: flex-end; }
.task-edit .field { min-width: 14rem; flex: 1 1 14rem; }
.task-edit .field label { margin-top: 0; }
.task-edit button { margin-top: 0; }
.back { margin: 0 0 8px; }
</style>
