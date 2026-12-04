<script setup lang="ts">
// The client portal frame (DESIGN.md: Layout, Components): navy sidebar with the
// logo section from 768 px, a bottom tab bar below that. The menu never
// changes: areas that come in later phases open a calm "Coming soon" page.
import { computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import PortalIcon, { PATHS } from './PortalIcon.vue';
import { site } from '../config/site';
import { useOverview } from '../stores/overview';

const overview = useOverview();
onMounted(() => {
  if (!overview.data) overview.load();
});
const route = useRoute();

type Item = { name: string; label: string; icon: keyof typeof PATHS };
const main: Item[] = [
  { name: 'home', label: 'Home', icon: 'home' },
  { name: 'getting-started', label: 'Getting started', icon: 'flag' },
  { name: 'project', label: 'Your project', icon: 'layers' },
  { name: 'requests', label: 'Requests', icon: 'bulb' },
  { name: 'messages', label: 'Messages', icon: 'message' },
  { name: 'files', label: 'Files', icon: 'folder' },
  { name: 'invoices', label: 'Invoices', icon: 'receipt' },
];
const bottom: Item[] = [
  { name: 'updates', label: 'Updates', icon: 'bell' },
  { name: 'help', label: 'Help and contact', icon: 'help' },
  { name: 'account', label: 'Your account', icon: 'user' },
];
const tabs: Item[] = [
  { name: 'home', label: 'Home', icon: 'home' },
  { name: 'project', label: 'Project', icon: 'layers' },
  { name: 'messages', label: 'Messages', icon: 'message' },
  { name: 'files', label: 'Files', icon: 'folder' },
  { name: 'more', label: 'More', icon: 'more' },
];
/** Items reached through "More" on phones count as "More" being current. */
const inMore = computed(() => !tabs.some((t) => t.name === route.name));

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
      <ul class="nav-list">
        <li v-for="i in main" :key="i.name">
          <router-link :to="{ name: i.name }" class="nav-item">
            <PortalIcon :name="i.icon" />
            <span>{{ i.label }}</span>
            <span v-if="i.name === 'getting-started' && onboardingDone" class="nav-note">
              <PortalIcon name="check" /> Complete
            </span>
          </router-link>
        </li>
      </ul>
      <ul class="nav-list nav-bottom">
        <li v-for="i in bottom" :key="i.name">
          <router-link :to="{ name: i.name }" class="nav-item">
            <PortalIcon :name="i.icon" />
            <span>{{ i.label }}</span>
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
        <!-- Home and Help already say it in the contact card, so it is not repeated at the foot. -->
        <p v-if="!['home', 'help'].includes(String(route.name))" class="reply-promise">{{ site.replyPromise }}</p>
      </main>
    </div>

    <nav class="tabbar" aria-label="Portal tabs">
      <ul>
        <li v-for="t in tabs" :key="t.name">
          <router-link :to="{ name: t.name }" class="tab"
            :class="{ 'is-current': t.name === 'more' && inMore }"
            v-bind="t.name === 'more' && inMore ? { 'aria-current': 'page' } : {}">
            <PortalIcon :name="t.icon" />
            <span>{{ t.label }}</span>
          </router-link>
        </li>
      </ul>
    </nav>
  </div>
</template>
