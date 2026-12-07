<script setup lang="ts">
import BaseButton from '../../ui/BaseButton.vue';
// Notifications (staff): new team messages and comments on contacts, newest first, plus what clients wrote.
// Each line links to the place it is about. Mark read or unread, delete one or many. Deleting a notification
// never deletes the message. Rows are per person: what one of you deletes stays for the other.
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import ClientInbox from '../../components/ClientInbox.vue';
import PortalIcon from '../../components/PortalIcon.vue';
import { adminApi } from '../../lib/adminApi';
import { formatDateTime } from '../../lib/format';
import { useTeamUnread } from '../../stores/teamUnread';
import type { TeamNotification } from '../../contract';

const router = useRouter();
const team = useTeamUnread();
const items = ref<TeamNotification[] | null>(null);
const picked = ref<Set<string>>(new Set());
const problem = ref('');
const busy = ref(false);

const unread = computed(() => (items.value ?? []).filter((n) => !n.read).length);
const allPicked = computed(() => !!items.value?.length && items.value.every((n) => picked.value.has(n.id)));
const pickedIds = computed(() => [...picked.value]);
const pickedUnread = computed(() => (items.value ?? []).some((n) => picked.value.has(n.id) && !n.read));

async function load() {
  try {
    const r = await adminApi.teamNotifications();
    items.value = r.items;
    team.notifications = r.unread;
    picked.value = new Set([...picked.value].filter((id) => r.items.some((n) => n.id === id)));
  } catch {
    problem.value = 'We could not load notifications. Please reload the page.';
  }
}
onMounted(load);

async function run(fn: () => Promise<unknown>) {
  busy.value = true;
  problem.value = '';
  try {
    await fn();
    await load();
  } catch {
    problem.value = 'That did not save. Please try again.';
  } finally {
    busy.value = false;
  }
}
const toggle = (id: string, on: boolean) => {
  const s = new Set(picked.value);
  if (on) s.add(id);
  else s.delete(id);
  picked.value = s;
};
const toggleAll = (on: boolean) => (picked.value = on ? new Set((items.value ?? []).map((n) => n.id)) : new Set());
const mark = (ids: string[], read: boolean) => run(() => adminApi.teamNotificationsMark(ids, read));
const remove = (ids: string[]) => run(async () => {
  await adminApi.teamNotificationsDelete(ids);
  picked.value = new Set();
});
async function open(n: TeamNotification) {
  if (!n.read) await adminApi.teamNotificationsMark([n.id], true).catch(() => undefined);
  router.push(n.link);
}
</script>

<template>
  <div class="record">
    <header class="page-head">
      <div>
        <h1>Notifications</h1>
        <p class="lead-line">New team messages and comments on contacts, then what clients wrote. Deleting a notification keeps the message.</p>
      </div>
    </header>

    <section class="panel" aria-labelledby="notif">
      <h2 id="notif">Team messages and comments</h2>
      <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      <p v-if="!items && !problem" role="status">Loading…</p>
      <p v-else-if="items && !items.length" class="hint">Nothing here yet. New team messages and comments show up here.</p>
      <template v-else-if="items">
        <p class="hint" role="status">{{ unread ? `${unread} unread.` : 'You have read everything.' }}</p>
        <div class="bulk">
          <label class="pick-all"><input type="checkbox" :checked="allPicked" @change="toggleAll(($event.target as HTMLInputElement).checked)" /> Select all</label>
          <BaseButton v-if="pickedIds.length" type="button" variant="secondary" :disabled="busy" icon="check" title="Mark the selected notifications as read" @click="mark(pickedIds, true)">Read</BaseButton>
          <BaseButton v-if="pickedIds.length" type="button" variant="secondary" :disabled="busy" icon="bell" title="Mark the selected notifications as unread" @click="mark(pickedIds, false)">Unread</BaseButton>
          <BaseButton v-if="pickedIds.length" type="button" variant="danger" :disabled="busy" icon="trash" title="Delete the selected notifications. The messages stay." @click="remove(pickedIds)">Delete {{ pickedIds.length }}</BaseButton>
          <BaseButton v-else-if="unread" type="button" variant="secondary" :disabled="busy" icon="check" title="Mark every notification as read" @click="mark([], true)">All read</BaseButton>
        </div>
        <ul class="notif-list">
          <li v-for="n in items" :key="n.id" :class="{ unread: !n.read }">
            <input :id="`n-${n.id}`" type="checkbox" :checked="picked.has(n.id)" @change="toggle(n.id, ($event.target as HTMLInputElement).checked)" />
            <label :for="`n-${n.id}`" class="sr-only">Select: {{ n.title }}</label>
            <span class="notif-main">
              <a :href="n.link" @click.prevent="open(n)"><strong>{{ n.title }}</strong></a>
              <span v-if="n.preview" class="row-sub">{{ n.preview }}</span>
              <span class="row-sub">{{ formatDateTime(n.createdAt) }}</span>
            </span>
            <span class="notif-tags">
              <span v-if="n.mentioned" class="tag tag-today">Mentions you</span>
              <span :class="['tag', n.read ? 'tag-later' : 'tag-waiting']">{{ n.read ? 'Read' : 'New' }}</span>
            </span>
            <span class="icon-actions">
              <BaseButton type="button" variant="secondary" class="compact" :disabled="busy" icon-only :icon="n.read ? 'bell' : 'check'" :title="n.read ? 'Mark as unread' : 'Mark as read'" @click="mark([n.id], !n.read)">{{ n.read ? 'Mark as unread' : 'Mark as read' }}</BaseButton>
              <BaseButton type="button" variant="danger" class="compact" :disabled="busy" icon-only icon="trash" title="Delete this notification. The message stays." @click="remove([n.id])">Delete</BaseButton>
            </span>
          </li>
        </ul>
      </template>
    </section>

    <ClientInbox />
  </div>
</template>

<style scoped>
.bulk { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 0 0 8px; }
.pick-all { display: inline-flex; gap: 8px; align-items: center; margin-right: 8px; }
.notif-list { list-style: none; margin: 0; padding: 0; }
.notif-list li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; gap: 6px 12px; align-items: center; padding: 12px 0; border-top: 1px solid var(--row-line); }
.notif-list li:first-child { border-top: 0; }
.notif-list li.unread { background: var(--sea-soft); margin: 0 -8px; padding-left: 8px; padding-right: 8px; border-radius: 8px; }
.notif-main { display: grid; gap: 2px; overflow-wrap: anywhere; }
.notif-tags { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
@media (max-width: 720px) {
  .notif-list li { grid-template-columns: auto minmax(0, 1fr); }
  .notif-tags, .icon-actions { grid-column: 2; justify-content: flex-start; }
}
</style>
