<script setup lang="ts">
// Updates (the bell): what changed since the last visit, newest first. Each line says in words whether it
// is new or already seen, and goes to the place it is about. Nothing here copies what anyone wrote.
import { onMounted, ref } from 'vue';
import { clientApi } from '../../lib/clientApi';
import { formatDate } from '../../lib/format';
import { useNotificationCount } from '../../stores/notificationCount';
import type { z } from 'zod';
import type { notificationRecord } from '../../contract';

type Item = z.infer<typeof notificationRecord>;
const items = ref<Item[] | null>(null);
const problem = ref('');
const busy = ref(false);
const count = useNotificationCount();

function take(r: { unread: number; items: Item[] }) {
  items.value = r.items;
  count.unread = r.unread;
}
onMounted(async () => {
  try {
    take(await clientApi.notifications());
  } catch {
    problem.value = 'We could not load your updates. Please reload the page.';
  }
});
async function mark(id?: string) {
  busy.value = true;
  problem.value = '';
  try {
    take(await clientApi.readNotifications(id));
  } catch {
    problem.value = 'That did not save. Please try again.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <h1>Updates</h1>
  <section class="panel" aria-label="Updates">
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-if="!items && !problem" role="status">Loading…</p>
    <p v-else-if="items && !items.length" class="hint">Nothing new yet. When something changes, you will see it here and get one email.</p>
    <template v-else-if="items">
      <p class="hint" role="status">{{ count.unread ? `${count.unread} not seen yet.` : 'You have seen everything.' }}</p>
      <div v-if="count.unread" class="button-row"><button type="button" class="secondary" :disabled="busy" @click="mark()">Mark all as seen</button></div>
      <ul class="upd-list">
        <li v-for="n in items" :key="n.id">
          <span class="upd-main">
            <router-link :to="n.link">{{ n.title }}</router-link>
            <span class="row-sub">{{ formatDate(n.createdAt) }}</span>
          </span>
          <span :class="['tag', n.read ? 'tag-later' : 'tag-waiting']">{{ n.read ? 'Seen' : 'New' }}</span>
          <button v-if="!n.read" type="button" class="secondary upd-mark" :disabled="busy" @click="mark(n.id)">Mark as seen<span class="sr-only">: {{ n.title }}</span></button>
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.upd-list { list-style: none; margin: 0; padding: 0; }
.upd-list li { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: .35rem 1rem; align-items: center; padding: .75rem 0; border-top: 1px solid var(--row-line); }
.upd-list li:first-child { border-top: 0; }
.upd-main { display: grid; gap: .1rem; overflow-wrap: anywhere; }
.upd-mark:hover:not(:disabled) { background: transparent; color: inherit; }
@media (max-width: 767px) { .upd-list li { grid-template-columns: minmax(0, 1fr) auto; } .upd-mark { grid-column: 1 / -1; justify-self: start; } }
</style>
