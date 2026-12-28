<script setup lang="ts">
// The client portal frame (DESIGN.md: Layout, Components): navy sidebar with the
// logo section from 768 px, a bottom tab bar below that. The menu never
// changes: areas that come in later phases open a calm "Coming soon" page.
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import PortalIcon, { PATHS } from './PortalIcon.vue';
import { site } from '../config/site';
import { useOverview } from '../stores/overview';
import { useActionCount } from '../stores/actionCount';
import { useNotificationCount } from '../stores/notificationCount';
import { usePolling } from '../lib/usePolling';
import PortalTour from './PortalTour.vue';
import { useSession } from '../stores/session';

const session = useSession();
/** The menu item the first-login guide is pointing at, outlined so the person can see where it lives. */
const tourTarget = ref<string | null>(null);
/** On phones the guide points at More for items that live there. */
const tabTarget = computed(() => (tourTarget.value && !tabs.some((t) => t.name === tourTarget.value) ? 'more' : tourTarget.value));

const overview = useOverview();
const actionCount = useActionCount();
const notificationCount = useNotificationCount();
onMounted(() => {
  if (!overview.data) overview.load();
  actionCount.load();
  notificationCount.load();
});
usePolling(() => {
  actionCount.load();
  notificationCount.load();
});
const route = useRoute();

type Item = { name: string; label: string; icon: keyof typeof PATHS };
const main: Item[] = [
  { name: 'home', label: 'Home', icon: 'home' },
  { name: 'getting-started', label: 'Getting started', icon: 'flag' },
  { name: 'project', label: 'Your project', icon: 'layers' },
  { name: 'actions', label: 'Actions', icon: 'bulb' },
  { name: 'messages', label: 'Messages', icon: 'message' },
  { name: 'files', label: 'Files', icon: 'folder' },
  { name: 'requirements', label: 'Requirements', icon: 'list' },
  { name: 'invoices', label: 'Invoices', icon: 'receipt' },
];
const bottom: Item[] = [
  { name: 'updates', label: 'Updates', icon: 'bell' },
  { name: 'help', label: 'Help and contact', icon: 'help' },
  { name: 'account', label: 'Your account', icon: 'user' },
];
const tabs: Item[] = [
  { name: 'home', label: 'Home', icon: 'home' },
  { name: 'getting-started', label: 'Steps', icon: 'flag' },
  { name: 'messages', label: 'Messages', icon: 'message' },
  { name: 'files', label: 'Files', icon: 'folder' },
  { name: 'more', label: 'More', icon: 'more' },
];
/** Items reached through "More" on phones count as "More" being current. */
const inMore = computed(() => !tabs.some((t) => t.name === route.name));

/** The main menu in three small groups of related items (at most three each). The order never changes: groups only separate. */
const MAIN_GROUPS: string[][] = [
  ['home', 'getting-started', 'project'],
  ['actions', 'messages', 'files'],
  ['requirements', 'invoices'],
];
const mainGroups = MAIN_GROUPS.map((names) => names.map((n) => main.find((i) => i.name === n)!));

const project = computed(() => overview.data?.project ?? null);
const onboardingDone = computed(() => !!project.value && project.value.phase !== 'onboarding');
</script>

<template>
  <div class="portal">
    <div class="sidebar-col">
    <nav class="sidebar" aria-label="Portal">
      <router-link class="logo" :to="{ name: 'home' }">
        <span class="logo-tile"><PortalIcon name="click" /></span>
        <span class="logo-text">
          <span class="logo-brand">{{ site.brandName }}</span>
          <span class="logo-sub">Client portal</span>
        </span>
      </router-link>
      <div v-if="project" class="project-box">
        <span class="project-org">{{ project.organizationName }}</span>
        <span class="project-name">{{ project.name }}</span>
      </div>
      <ul v-for="(group, g) in mainGroups" :key="g" class="nav-list nav-group">
        <li v-for="i in group" :key="i.name">
          <router-link :to="{ name: i.name }" class="nav-item" :class="{ 'is-tour': tourTarget === i.name }">
            <PortalIcon :name="i.icon" />
            <span>{{ i.label }}</span>
            <span v-if="i.name === 'getting-started' && onboardingDone" class="nav-note">
              <PortalIcon name="check" /> Complete
            </span>
            <span v-if="i.name === 'actions' && actionCount.open" class="nav-badge">{{ actionCount.open }}<span class="sr-only"> open</span></span>
            <span v-if="i.name === 'messages' && notificationCount.messages" class="nav-badge">{{ notificationCount.messages }}<span class="sr-only"> new {{ notificationCount.messages === 1 ? 'message' : 'messages' }}</span></span>
          </router-link>
        </li>
      </ul>
      <ul class="nav-list nav-bottom">
        <li v-for="i in bottom" :key="i.name">
          <router-link :to="{ name: i.name }" class="nav-item" :class="{ 'is-tour': tourTarget === i.name || (tourTarget === 'updates' && i.name !== 'account') }">
            <PortalIcon :name="i.icon" />
            <span>{{ i.label }}</span>
            <span v-if="i.name === 'updates' && notificationCount.unread" class="nav-badge">{{ notificationCount.unread }}<span class="sr-only"> not seen yet</span></span>
          </router-link>
        </li>
      </ul>
    </nav>
    </div>

    <div class="portal-body">
      <div class="phone-top">
        <router-link class="phone-logo" :to="{ name: 'home' }">
          <span class="logo-tile"><PortalIcon name="click" /></span>
          <span>Client portal</span>
        </router-link>
      </div>
      <main id="main" tabindex="-1" class="portal-main">
        <slot />
      </main>
    </div>

    <PortalTour :email="session.me?.email ?? ''" @target="tourTarget = $event" />

    <nav class="tabbar" aria-label="Portal tabs">
      <ul>
        <li v-for="t in tabs" :key="t.name">
          <router-link :to="{ name: t.name }" class="tab"
            :class="{ 'is-current': t.name === 'more' && inMore, 'is-tour': tabTarget === t.name }"
            v-bind="t.name === 'more' && inMore ? { 'aria-current': 'page' } : {}">
            <PortalIcon :name="t.icon" />
            <span>{{ t.label }}</span>
            <span v-if="t.name === 'messages' && notificationCount.messages" class="nav-badge">{{ notificationCount.messages }}<span class="sr-only"> new {{ notificationCount.messages === 1 ? 'message' : 'messages' }}</span></span>
            <span v-if="t.name === 'more' && actionCount.open + notificationCount.unread" class="nav-badge">{{ actionCount.open + notificationCount.unread }}<span class="sr-only"> open actions or updates not seen yet</span></span>
          </router-link>
        </li>
      </ul>
    </nav>
  </div>
</template>

<style scoped>
/* The menu item the first-login guide is talking about */
.is-tour { outline: 3px solid var(--sand-edge); outline-offset: -3px; border-radius: 8px; }
</style>
