<script setup lang="ts">
// The bell in the staff top bar: a dropdown with the newest client messages and comments, an Unread and an All tab,
// Mark all as read, a dot on what is new, a visible Delete on every line, and a gear for the sound.
// The full list (select several, delete in bulk) is the Notifications page. Client messages and comments only.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import BaseButton from '../ui/BaseButton.vue';
import PortalIcon from './PortalIcon.vue';
import { adminApi } from '../lib/adminApi';
import { formatDateTime } from '../lib/format';
import { playChime, setSound, soundOn } from '../lib/notifySound';
import { useTeamUnread } from '../stores/teamUnread';
import { areaLabel, itemHeading } from '../lib/clientItems';
import type { ClientItem } from '../contract';

const router = useRouter();
const team = useTeamUnread();
const open = ref(false);
const settings = ref(false);
const tab = ref<'unread' | 'all'>('unread');
const items = ref<ClientItem[]>([]);
const busy = ref(false);
const problem = ref('');
const sound = ref(soundOn());
const root = ref<HTMLElement | null>(null);

const shown = computed(() => (tab.value === 'unread' ? items.value.filter((n) => !n.read) : items.value).slice(0, 30));
const unreadCount = computed(() => items.value.filter((n) => !n.read).length);

async function load() {
  try {
    const r = await adminApi.clientItems();
    items.value = r.items;
    team.take(r.unread);
  } catch {
    problem.value = 'We could not load notifications.';
  }
}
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
const markAll = () => run(() => adminApi.clientItemsMark([], true));
const toggleRead = (n: ClientItem) => run(() => adminApi.clientItemsMark([n.id], !n.read));
const remove = (n: ClientItem) => run(() => adminApi.clientItemsDelete([n.id]));
async function go(n: ClientItem) {
  if (!n.read) await adminApi.clientItemsMark([n.id], true).catch(() => undefined);
  open.value = false;
  router.push(n.link);
  void load();
}
function toggleSound(on: boolean) {
  sound.value = on;
  setSound(on);
  if (on) playChime();
}
watch(open, (o) => {
  if (o) void load();
  else settings.value = false;
});
// Keep the list fresh while it is open (the badge itself is refreshed by the layout).
watch(() => team.notifications, () => {
  if (open.value) void load();
});

function onDocClick(e: MouseEvent) {
  if (open.value && root.value && !root.value.contains(e.target as Node)) open.value = false;
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') open.value = false;
}
onMounted(() => {
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onKey);
});
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick);
  document.removeEventListener('keydown', onKey);
});
</script>

<template>
  <div ref="root" class="bell">
    <BaseButton type="button" variant="secondary" class="bell-btn" :class="{ on: open }" :aria-expanded="open" title="Notifications" @click="open = !open">
      <PortalIcon name="bell" />
      <span v-if="team.notificationsTotal" class="bell-badge">{{ team.notificationsTotal > 99 ? '99+' : team.notificationsTotal }}</span>
      <span class="sr-only">Notifications</span>
    </BaseButton>

    <div v-if="open" class="bell-panel" role="dialog" aria-label="Notifications">
      <div class="bell-head">
        <strong>Notifications</strong>
        <span class="bell-head-actions">
          <BaseButton v-if="unreadCount" type="button" variant="link" class="link-btn" :disabled="busy" title="Mark every notification as read" @click="markAll">Mark all as read</BaseButton>
          <BaseButton type="button" variant="secondary" class="icon-btn" :class="{ on: settings }" title="Settings" :aria-expanded="settings" @click="settings = !settings">
            <PortalIcon name="gear" /><span class="sr-only">Settings</span>
          </BaseButton>
        </span>
      </div>

      <div v-if="settings" class="bell-settings">
        <label class="switch"><input type="checkbox" :checked="sound" @change="toggleSound(($event.target as HTMLInputElement).checked)" /> Play a sound when a new notification arrives</label>
        <span class="row-sub">Saved on this device only.</span>
      </div>

      <div class="bell-tabs" role="group" aria-label="Show">
        <BaseButton type="button" variant="link" :class="{ active: tab === 'unread' }" @click="tab = 'unread'">Unread <span class="pill">{{ unreadCount }}</span></BaseButton>
        <BaseButton type="button" variant="link" :class="{ active: tab === 'all' }" @click="tab = 'all'">All <span class="pill">{{ items.length }}</span></BaseButton>
      </div>

      <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      <ul v-if="shown.length" class="bell-list">
        <li v-for="n in shown" :key="n.id" :class="{ unread: !n.read }">
          <span class="dot" :class="{ new: !n.read }" aria-hidden="true"></span>
          <a :href="n.link" class="bell-main" @click.prevent="go(n)">
            <strong>{{ itemHeading(n) }}</strong>
            <span class="row-sub">{{ n.preview }}</span>
            <span class="row-sub">{{ areaLabel(n) }} · {{ formatDateTime(n.createdAt) }}</span>
          </a>
          <span class="bell-row-actions">
            <BaseButton type="button" variant="secondary" class="icon-btn" :disabled="busy" :title="n.read ? 'Mark as unread' : 'Mark as read'" @click="toggleRead(n)">
              <PortalIcon :name="n.read ? 'bell' : 'check'" /><span class="sr-only">{{ n.read ? 'Mark as unread' : 'Mark as read' }}</span>
            </BaseButton>
            <BaseButton type="button" variant="danger" class="icon-btn danger" :disabled="busy" title="Delete this notification. The message stays." @click="remove(n)">
              <PortalIcon name="trash" /><span class="sr-only">Delete</span>
            </BaseButton>
          </span>
        </li>
      </ul>
      <p v-else class="hint bell-empty">{{ tab === 'unread' ? 'You are all caught up.' : 'Nothing here yet.' }}</p>

      <div class="bell-foot">
        <router-link :to="{ name: 'admin-notifications' }" @click="open = false">See all, select several and delete in bulk</router-link>
      </div>
    </div>
  </div>
</template>

<style scoped>
.bell { position: relative; }
.bell-btn { position: relative; }
.bell-tabs > * { border-radius: 0; border-bottom: 2px solid transparent; }
.icon-btn { width: 40px; min-width: 40px; min-height: 40px; padding: 0; justify-content: center; gap: 0; }
.bell-btn:hover, .bell-btn.on { background: var(--sea-soft); }
.bell-badge { position: absolute; top: -6px; right: -6px; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 999px; background: var(--accent); color: var(--white); font-size: var(--text-caption); font-weight: 700; display: inline-flex; align-items: center; justify-content: center; }
.bell-panel { position: absolute; right: 0; top: calc(100% + 8px); z-index: 30; width: min(400px, calc(100vw - 24px)); max-height: min(70vh, 560px); overflow: auto; background: var(--white); border: 1px solid var(--line); border-radius: 14px; box-shadow: 0 12px 32px rgb(0 0 0 / 0.16); }
.bell-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 14px 16px 8px; }
.bell-head-actions { display: inline-flex; align-items: center; gap: 8px; }
.bell-settings { display: grid; gap: 4px; margin: 0 16px 8px; padding: 10px 12px; background: var(--sea-soft); border-radius: 10px; }
.switch { display: flex; gap: 8px; align-items: center; }
.bell-tabs { display: flex; gap: 4px; padding: 0 12px; border-bottom: 1px solid var(--line); }
.bell-tabs .active { color: var(--navy-deep); font-weight: 700; border-bottom-color: var(--navy-deep); }
.pill { display: inline-block; min-width: 20px; padding: 0 6px; border-radius: 999px; background: var(--sea-soft); font-size: var(--text-caption); text-align: center; }
.bell-tabs .active .pill { background: var(--navy-deep); color: var(--white); }
.bell-list { list-style: none; margin: 0; padding: 0; }
.bell-list li { display: grid; grid-template-columns: 12px minmax(0, 1fr) auto; gap: 8px; align-items: start; padding: 12px 12px 12px 14px; border-bottom: 1px solid var(--row-line); }
.bell-list li.unread { background: var(--sea-soft); }
.dot { width: 8px; height: 8px; margin-top: 7px; border-radius: 50%; background: transparent; }
.dot.new { background: var(--accent); }
.bell-main { display: grid; gap: 2px; text-decoration: none; color: inherit; overflow-wrap: anywhere; }
.bell-row-actions { display: inline-flex; gap: 2px; }
.bell-empty, .problem { margin: 16px; }
.bell-foot { padding: 10px 16px; border-top: 1px solid var(--line); text-align: center; }
</style>
