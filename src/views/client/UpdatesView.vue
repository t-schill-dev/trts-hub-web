<script setup lang="ts">
import { PROBLEMS } from '../../copy/problems';
import ProblemNote from '../../components/ProblemNote.vue';
import { describe, type Problem } from '../../lib/problems';
import BaseButton from '../../ui/BaseButton.vue';
// Updates (the bell): what changed since the last visit, newest first. Each line says in words whether it
// is new or already seen, and goes to the place it is about. Nothing here copies what anyone wrote.
// New messages from the team are not listed here: they show on Messages, with a count beside it in the menu.
import { onMounted, ref } from 'vue';
import { clientApi } from '../../lib/clientApi';
import { formatDate } from '../../lib/format';
import { isMessage, useNotificationCount } from '../../stores/notificationCount';
import type { z } from 'zod';
import type { notificationRecord } from '../../contract';

type Item = z.infer<typeof notificationRecord>;
const items = ref<Item[] | null>(null);
const problem = ref('');
const helpNote = ref(false);
const busy = ref(false);
const count = useNotificationCount();

function take(r: { unread: number; items: Item[] }) {
  items.value = r.items.filter((n) => !isMessage(n));
  count.take(r);
}
onMounted(async () => {
  try {
    take(await clientApi.notifications());
  } catch (e) {
    const r = describe(e, PROBLEMS.loadUpdates);
    problem.value = r.text;
    helpNote.value = r.help;
  }
});
async function mark(id?: string) {
  busy.value = true;
  problem.value = '';
  try {
    if (id) take(await clientApi.readNotifications(id));
    else {
      // "Mark all seen" marks what is listed here; new messages stay new until Messages is opened.
      let last: { unread: number; items: Item[] } | null = null;
      for (const n of items.value ?? []) if (!n.read) last = await clientApi.readNotifications(n.id);
      if (last) take(last);
    }
  } catch (e) {
    const r = describe(e, PROBLEMS.saveFailed);
    problem.value = r.text;
    helpNote.value = r.help;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <h1>Updates</h1>
  <section class="panel" aria-label="Updates">
    <ProblemNote :text="problem" :help="helpNote" />
    <p v-if="!items && !problem" role="status">Loading…</p>
    <p v-else-if="items && !items.length" class="hint">Nothing new yet. When something changes, you will see it here and get one email.</p>
    <template v-else-if="items">
      <p class="hint" role="status">{{ count.unread ? `${count.unread} not seen yet.` : 'You have seen everything.' }}</p>
      <div v-if="count.unread" class="button-row"><BaseButton type="button" variant="secondary" :disabled="busy" @click="mark()" icon="check">Mark all seen</BaseButton></div>
      <ul class="upd-list">
        <li v-for="n in items" :key="n.id">
          <span class="upd-main">
            <router-link :to="n.link" @click="!n.read && mark(n.id)">{{ n.title }}</router-link>
            <span class="row-sub">{{ formatDate(n.createdAt) }}</span>
          </span>
          <span :class="['tag', n.read ? 'tag-later' : 'tag-waiting']">{{ n.read ? 'Seen' : 'New' }}</span>
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.upd-list { list-style: none; margin: 0; padding: 0; }
.upd-list li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .35rem 1rem; align-items: center; padding: .75rem 0; border-top: 1px solid var(--row-line); }
.upd-list li:first-child { border-top: 0; }
.upd-main { display: grid; gap: .1rem; overflow-wrap: anywhere; }
</style>
