<script setup lang="ts">
// The bell in the staff top bar: the newest unread client messages and comments, each opening its
// project in Messages, plus a link to everything unread. Read state is the same as in Messages.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import PortalIcon from './PortalIcon.vue';
import { adminApi } from '../lib/adminApi';
import { usePolling } from '../lib/usePolling';
import { useTeamUnread } from '../stores/teamUnread';
import { formatDateTime } from '../lib/format';

type Item = Awaited<ReturnType<typeof adminApi.inboxItems>>['items'][number];
const team = useTeamUnread();
const route = useRoute();
const open = ref(false);
const items = ref<Item[]>([]);
const root = ref<HTMLElement | null>(null);
const count = computed(() => team.teamTotal + team.notificationsTotal);
const teamChannels = computed(() => (team.summary?.channels ?? []).filter((c) => c.unread > 0 && !team.mutedChannels.includes(c.id)));
const shown = computed(() => items.value.filter((i) => !team.mutedProjects.includes(i.projectId)));

async function load() {
  try {
    items.value = (await adminApi.inboxItems('all', 'unread')).items.filter((i) => i.kind !== 'task').slice(0, 6);
  } catch {
    /* The list stays as it was. */
  }
}
onMounted(() => {
  load();
  document.addEventListener('click', outside);
});
onBeforeUnmount(() => document.removeEventListener('click', outside));
usePolling(() => load(), 30_000);
function outside(e: MouseEvent) {
  if (open.value && root.value && !root.value.contains(e.target as Node)) open.value = false;
}
watch(() => route.fullPath, () => (open.value = false));
const link = (i: Item) => ({ name: 'admin-messages', query: { project: i.projectId, ...(i.kind === 'comment' ? { tab: 'comments' } : {}) } });
const snippet = (t: string) => (t.length > 80 ? `${t.slice(0, 80)}…` : t);
</script>

<template>
  <div ref="root" class="bell" @keydown.esc="open = false">
    <button type="button" class="bell-btn" :aria-expanded="open" aria-haspopup="true" title="New messages and comments" @click="open = !open">
      <PortalIcon name="bell" />
      <span class="sr-only">New messages and comments</span>
      <span v-if="count" class="bell-count">{{ count }}<span class="sr-only"> unread</span></span>
    </button>
    <div v-if="open" class="bell-pop" role="group" aria-label="New messages and comments">
      <p v-if="!shown.length && !teamChannels.length" class="hint">Nothing new. You are all caught up.</p>
      <ul class="bell-list">
        <li v-for="c in teamChannels" :key="c.id">
          <router-link :to="{ name: 'admin-messages', query: { channel: c.id } }"><strong># {{ c.name }}</strong><span class="hint">{{ c.unread }} new in the team channel</span></router-link>
        </li>
        <li v-for="i in shown" :key="i.id">
          <router-link :to="link(i)">
            <strong>{{ i.organizationName }}</strong>
            <span class="hint">{{ i.projectName }} · {{ i.kind === 'comment' ? 'Comment' : 'Message' }} · {{ formatDateTime(i.createdAt) }}</span>
            <span class="bell-text">{{ snippet(i.body) }}</span>
          </router-link>
        </li>
      </ul>
      <router-link class="bell-all" :to="{ name: 'admin-messages', query: { view: 'unread' } }">Open all unread</router-link>
    </div>
  </div>
</template>

<style scoped>
.bell { position: relative; display: inline-block; }
.bell-btn { position: relative; margin: 0; min-width: 44px; min-height: 44px; padding: 0 10px; display: inline-flex; align-items: center; justify-content: center; background: transparent; color: inherit; border: 1px solid var(--line); border-radius: 10px; }
.bell-count { position: absolute; top: 2px; right: 2px; min-width: 1.2rem; padding: 0 4px; border-radius: 999px; background: var(--copper, #a8672f); color: #fff; font-size: .75rem; font-weight: 700; line-height: 1.2rem; }
.bell-pop { position: absolute; right: 0; top: calc(100% + 6px); z-index: 30; width: min(24rem, 90vw); max-height: 70vh; overflow-y: auto; background: #fff; color: var(--ink, #1c2430); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 8px 24px rgb(0 0 0 / 18%); padding: 8px; }
.bell-list { list-style: none; margin: 0; padding: 0; }
.bell-list a, .bell-all { display: flex; flex-direction: column; gap: 2px; padding: 8px; border-radius: 8px; text-decoration: none; color: inherit; min-height: 44px; }
.bell-list a:hover, .bell-all:hover { background: var(--sand, #f6f1e9); }
.bell-text { overflow-wrap: anywhere; }
.bell-all { margin-top: 4px; border-top: 1px solid var(--line); border-radius: 0 0 8px 8px; font-weight: 700; justify-content: center; }
</style>
