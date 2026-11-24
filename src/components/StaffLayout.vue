<script setup lang="ts">
// The staff frame (owner and assistant): the same navy sidebar as the client
// portal, with a small "Staff" marker under the logo. The menu holds only what
// exists today; the sales items (Today, Pipeline, Contacts, Messages, Funnel)
// join it, in place, as those phases are built.
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PortalIcon, { PATHS } from './PortalIcon.vue';
import { site } from '../config/site';
import { useSession } from '../stores/session';
import { useOverview } from '../stores/overview';

const route = useRoute();
const router = useRouter();
const session = useSession();
const overview = useOverview();

type Item = { name: string; label: string; icon: keyof typeof PATHS; current: string[] };
const sales: Item[] = [
  { name: 'admin-pipeline', label: 'Pipeline', icon: 'board', current: ['admin-pipeline'] },
  { name: 'admin-contacts', label: 'Contacts', icon: 'users', current: ['admin-contacts', 'admin-contact'] },
];
const items: Item[] = [
  { name: 'admin', label: 'All clients', icon: 'list', current: ['admin', 'admin-client'] },
  { name: 'admin-new-client', label: 'Add client', icon: 'plus', current: ['admin-new-client'] },
  { name: 'admin-steps', label: 'Step templates', icon: 'layers', current: ['admin-steps'] },
];
const isCurrent = (i: Item) => i.current.includes(String(route.name));

const person = computed(() => session.me?.displayName || session.me?.email || '');
const initial = computed(() => person.value.trim().charAt(0).toUpperCase() || '?');

async function signOut() {
  await session.signOut();
  overview.clear();
  router.push({ name: 'sign-in' });
}
</script>

<template>
  <div class="portal staff">
    <div class="sidebar-col">
      <nav class="sidebar" aria-label="Staff">
        <router-link class="logo" :to="{ name: 'admin' }">
          <span class="logo-tile"><PortalIcon name="click" /></span>
          <span class="logo-text">
            <span class="logo-brand">{{ site.brandName }}</span>
          </span>
        </router-link>
        <p class="staff-marker">Staff</p>
        <p class="group-label">Sales</p>
        <ul class="nav-list">
          <li v-for="i in sales" :key="i.name">
            <router-link :to="{ name: i.name }" class="nav-item"
              :aria-current="isCurrent(i) ? 'page' : undefined">
              <PortalIcon :name="i.icon" />
              <span>{{ i.label }}</span>
            </router-link>
          </li>
        </ul>
        <p class="group-label">Clients</p>
        <ul class="nav-list">
          <li v-for="i in items" :key="i.name">
            <router-link :to="{ name: i.name }" class="nav-item"
              :aria-current="isCurrent(i) ? 'page' : undefined">
              <PortalIcon :name="i.icon" />
              <span>{{ i.label }}</span>
            </router-link>
          </li>
        </ul>
        <ul class="nav-list nav-bottom">
          <li>
            <button type="button" class="nav-item nav-button" @click="signOut">
              <PortalIcon name="signout" />
              <span>Sign out</span>
            </button>
          </li>
        </ul>
        <div class="who">
          <span class="who-avatar" aria-hidden="true">{{ initial }}</span>
          <span class="who-text">
            <span>{{ person }}</span>
            <span class="who-role">{{ session.isOwner ? 'Owner' : 'Assistant, read only' }}</span>
          </span>
        </div>
      </nav>
    </div>

    <div class="portal-body">
      <div class="phone-top">
        <router-link class="phone-logo" :to="{ name: 'admin' }">
          <span class="logo-tile"><PortalIcon name="click" /></span>
          <span>Staff</span>
        </router-link>
      </div>
      <main id="main" tabindex="-1" class="portal-main staff-main">
        <slot />
      </main>
    </div>

    <nav class="tabbar" aria-label="Staff tabs">
      <ul>
        <li v-for="i in [...sales, ...items.slice(0, 1)]" :key="i.name">
          <router-link :to="{ name: i.name }" class="tab" :aria-current="isCurrent(i) ? 'page' : undefined">
            <PortalIcon :name="i.icon" />
            <span>{{ i.label }}</span>
          </router-link>
        </li>
        <li>
          <button type="button" class="tab tab-button" @click="signOut">
            <PortalIcon name="signout" />
            <span>Sign out</span>
          </button>
        </li>
      </ul>
    </nav>
  </div>
</template>
