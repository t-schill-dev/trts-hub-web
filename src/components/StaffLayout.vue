<script setup lang="ts">
import BaseButton from '../ui/BaseButton.vue';
// The staff frame (owner and assistant): the same navy sidebar as the client
// portal, with a small "Staff" marker under the logo. The menu shows every
// planned item (staffMenu.ts); items not built yet open a "Not built yet" page.
import { computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PortalIcon from './PortalIcon.vue';
import FavoriteNavRow from './FavoriteNavRow.vue';
import NotificationBell from './NotificationBell.vue';
import { STAFF_BOTTOM, STAFF_MAIN, STAFF_MORE, STAFF_TABS, type StaffItem } from './staffMenu';
import { site } from '../config/site';
import { useSession } from '../stores/session';
import { useOverview } from '../stores/overview';
import { useTeamUnread } from '../stores/teamUnread';
import { useFavorites } from '../stores/favorites';
import { adminApi } from '../lib/adminApi';
import { usePolling } from '../lib/usePolling';
import { useDragReorder } from '../lib/dragReorder';

const route = useRoute();
const router = useRouter();
const session = useSession();
const overview = useOverview();
const team = useTeamUnread();
// Unread team messages: checked on load and every 30 seconds while the tab is visible.
const favorites = useFavorites();
/** The favorites can be dragged into a new order. */
const favReorder = useDragReorder({ ids: () => favorites.shown.map((f) => f.id), onMove: (id, to) => favorites.moveTo(id, to) });
onMounted(() => {
  team.load(session.isOwner);
  // My favorite clients: loaded for this account, then checked against the client list so archived ones drop out.
  favorites.start(session.me?.email ?? 'staff');
  adminApi.listClients().then((r) => favorites.reconcile(r)).catch(() => undefined);
});
usePolling(() => team.load(session.isOwner), 30_000);
const badge = (i: StaffItem) => (i.name === 'admin-messages' ? team.teamTotal + team.notificationsTotal : i.name === 'admin-email' ? team.emailTotal : 0);

/** On a favorite client's page the favorite row is the current item, so Clients is not also filled. */
const onFavorite = computed(() => route.name === 'organization-project' && favorites.shown.some((f) => f.id === String(route.params.id)));
const isCurrent = (i: StaffItem) => i.current.includes(String(route.name)) && !(i.name === 'admin' && onFavorite.value);

const isMore = computed(() => route.name === 'admin-more' || STAFF_MORE.some(isCurrent));
// Sidebar sections: consecutive items with the same group share one heading.
const sections = computed(() => {
  const out: { label: string; items: StaffItem[] }[] = [];
  for (const i of STAFF_MAIN) {
    const last = out[out.length - 1];
    if (last && last.label === i.group) last.items.push(i);
    else out.push({ label: i.group, items: [i] });
  }
  return out;
});
const person = computed(() => session.me?.displayName || session.me?.email || '');
// A zero-width space after the @ lets a long email wrap there instead of in the middle of a word.
const personWrapped = computed(() => person.value.replace('@', '@\u200b'));
const initial = computed(() => person.value.trim().charAt(0).toUpperCase() || '?');

async function signOut() {
  await session.signOut();
  overview.clear();
  team.clear();
  favorites.clear();
  router.push({ name: 'sign-in' });
}
</script>

<template>
  <div class="portal staff">
    <div class="sidebar-col">
      <nav class="sidebar" aria-label="Staff">
        <router-link class="logo" :to="{ name: 'admin-today' }">
          <span class="logo-tile"><PortalIcon name="click" /></span>
          <span class="logo-text">
            <span class="logo-brand">{{ site.brandName }}</span>
          </span>
        </router-link>
        <template v-for="s in sections" :key="s.label || 'top'">
          <div class="nav-section">
            <p v-if="s.label" class="group-label">{{ s.label }}</p>
            <ul class="nav-list">
              <li v-for="i in s.items" :key="i.name">
                <span v-if="i.ownerOnly && !session.isOwner" class="nav-item disabled" aria-disabled="true">
                  <PortalIcon :name="i.icon" />
                  <span>{{ i.label }}</span>
                  <span class="nav-note">Owner only</span>
                </span>
                <router-link v-else :to="{ name: i.name }" class="nav-item" :class="{ planned: i.planned }"
                  :aria-current="isCurrent(i) ? 'page' : undefined">
                  <PortalIcon :name="i.icon" />
                  <span>{{ i.label }}</span>
                  <span v-if="i.name === 'admin-email' && team.emailProblem" class="nav-error" role="img" aria-label="Email connection problem" title="Email connection problem">!</span>
                  <span v-if="badge(i)" class="nav-badge">{{ badge(i) }}<span class="sr-only"> unread</span></span>
                  <span v-else-if="i.planned" class="nav-note">Soon<span class="sr-only">, not built yet</span></span>
                </router-link>
                <!-- The owner's own list, directly under Clients (decision D7): at most 5, in the order they chose. -->
                <ul v-if="i.name === 'admin' && favorites.shown.length" class="fav-list" aria-label="Favorite clients">
                  <FavoriteNavRow v-for="(f, n) in favorites.shown" :key="f.id" :id="f.id" :name="f.name" :unread="team.byClient[f.id] ?? 0"
                    :class="favReorder.rowClass(n, f.id)" @dragstart="favReorder.start($event, f.id)" @dragend="favReorder.end()"
                    @dragover="favReorder.over($event, n)" @drop.prevent="favReorder.drop(n)" />
                </ul>
              </li>
            </ul>
          </div>
        </template>
        <ul class="nav-list nav-bottom">
          <li v-for="i in STAFF_BOTTOM" :key="i.name">
            <router-link :to="{ name: i.name }" class="nav-item"
              :aria-current="isCurrent(i) ? 'page' : undefined">
              <PortalIcon :name="i.icon" />
              <span>{{ i.label }}</span>
            </router-link>
          </li>
          <li>
            <BaseButton type="button" class="nav-item nav-button" @click="signOut">
              <PortalIcon name="signout" />
              <span>Sign out</span>
            </BaseButton>
          </li>
        </ul>
        <div class="who">
          <span class="who-avatar" aria-hidden="true">{{ initial }}</span>
          <span class="who-text">
            <span class="who-name" :title="person">{{ personWrapped }}</span>
            <span class="who-role">{{ session.isOwner ? 'Owner' : 'Assistant, read only' }}</span>
          </span>
        </div>
      </nav>
    </div>

    <div class="portal-body">
      <header class="phone-top">
        <router-link class="phone-logo" :to="{ name: 'admin-today' }">
          <span class="logo-tile"><PortalIcon name="click" /></span>
          <span>Staff</span>
        </router-link>
      </header>
      <div class="staff-bar"><NotificationBell /></div>
      <main id="main" tabindex="-1" class="portal-main staff-main">
        <slot />
      </main>
    </div>

    <nav class="tabbar" aria-label="Staff tabs">
      <ul>
        <li v-for="i in STAFF_TABS" :key="i.name">
          <router-link :to="{ name: i.name }" class="tab" :aria-current="isCurrent(i) ? 'page' : undefined">
            <PortalIcon :name="i.icon" />
            <span>{{ i.label }}</span>
          </router-link>
        </li>
        <li>
          <router-link :to="{ name: 'admin-more' }" class="tab"
            :aria-current="isMore ? 'page' : undefined">
            <PortalIcon name="more" />
            <span>More</span>
            <span v-if="team.total" class="nav-badge">{{ team.total }}<span class="sr-only"> unread</span></span>
          </router-link>
        </li>
      </ul>
    </nav>
  </div>
</template>

<style scoped>
.staff-bar { display: flex; justify-content: flex-end; padding: 8px 16px 0; }
</style>
