<script setup lang="ts">
import BaseButton from '../ui/BaseButton.vue';
// The relationship-management frame, shown with sample data only. Same navy
// sidebar as the portal; the menu follows the clickable mockup. Nothing here
// calls the API or saves anything.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import PortalIcon, { PATHS } from '../components/PortalIcon.vue';
import { site } from '../config/site';
import { usePreview } from './usePreview';
import './preview.css';

const route = useRoute();
const preview = usePreview();

type Item = { name: string; label: string; icon: keyof typeof PATHS; current?: string[]; note?: string };
const sales: Item[] = [
  { name: 'preview-today', label: 'Today', icon: 'calendar' },
  { name: 'preview-pipeline', label: 'Pipeline', icon: 'board' },
  { name: 'preview-funnel', label: 'Funnel and marketing', icon: 'funnel' },
  { name: 'preview-contacts', label: 'Contacts', icon: 'users', current: ['preview-contacts', 'preview-contact'] },
];
const team: Item[] = [{ name: 'preview-messages', label: 'Messages', icon: 'message', note: '2' }];
const tabNames = ['preview-today', 'preview-pipeline', 'preview-contacts', 'preview-messages'];
const tabs: Item[] = [...sales, ...team].filter((i) => tabNames.includes(i.name));
const isCurrent = (i: Item) => (i.current ?? [i.name]).includes(String(route.name));

const person = computed(() => (preview.readOnly ? 'Assistant' : (site.ownerFirstName ?? 'Owner')));
const initial = computed(() => person.value.charAt(0));
</script>

<template>
  <a class="skip" href="#main">Skip to main content</a>
  <p class="env-banner" role="note">
    Preview with sample data. Nothing here is saved, and no one can sign in from this screen.
  </p>
  <div class="portal staff">
    <div class="sidebar-col">
      <nav class="sidebar" aria-label="Staff">
        <router-link class="logo" :to="{ name: 'preview-today' }">
          <span class="logo-tile"><PortalIcon name="click" /></span>
          <span class="logo-text"><span class="logo-brand">{{ site.brandName }}</span></span>
        </router-link>
        <p class="staff-marker">Staff</p>
        <p class="group-label">Sales</p>
        <ul class="nav-list">
          <li v-for="i in sales" :key="i.name">
            <router-link :to="{ name: i.name }" class="nav-item" :aria-current="isCurrent(i) ? 'page' : undefined">
              <PortalIcon :name="i.icon" /><span>{{ i.label }}</span>
            </router-link>
          </li>
        </ul>
        <p class="group-label">Team</p>
        <ul class="nav-list">
          <li v-for="i in team" :key="i.name">
            <router-link :to="{ name: i.name }" class="nav-item" :aria-current="isCurrent(i) ? 'page' : undefined">
              <PortalIcon :name="i.icon" /><span>{{ i.label }}</span>
              <span v-if="i.note" class="nav-note">{{ i.note }} new</span>
            </router-link>
          </li>
        </ul>
        <ul class="nav-list nav-bottom">
          <li>
            <router-link :to="{ name: 'preview-client' }" class="nav-item"
              :aria-current="route.name === 'preview-client' ? 'page' : undefined">
              <PortalIcon name="eye" /><span>Preview client view</span>
            </router-link>
          </li>
        </ul>
        <div class="who">
          <span class="who-avatar" aria-hidden="true">{{ initial }}</span>
          <span class="who-text">
            <span>{{ person }}</span>
            <span class="who-role">{{ preview.readOnly ? 'Assistant, read only' : 'Owner' }}</span>
          </span>
        </div>
      </nav>
    </div>

    <div class="portal-body">
      <div class="phone-top">
        <router-link class="phone-logo" :to="{ name: 'preview-today' }">
          <span class="logo-tile"><PortalIcon name="click" /></span><span>Staff</span>
        </router-link>
      </div>
      <main id="main" tabindex="-1" class="portal-main staff-main preview-main">
        <div class="role-switch" role="group" aria-label="View as">
          <span class="role-label">View as</span>
          <BaseButton type="button" variant="secondary" :aria-pressed="!preview.readOnly"
            @click="preview.role = 'owner'">Owner</BaseButton>
          <BaseButton type="button" variant="secondary" :aria-pressed="preview.readOnly"
            @click="preview.role = 'assistant'">Assistant</BaseButton>
        </div>
        <p v-if="preview.readOnly" class="readonly-band" role="note">
          <strong>Read-only access.</strong> The assistant sees everything and can send messages and comments.
          Changes to records are made by {{ site.ownerFirstName }}.
        </p>
        <slot />
      </main>
    </div>

    <nav class="tabbar" aria-label="Staff tabs">
      <ul>
        <li v-for="i in tabs" :key="i.name">
          <router-link :to="{ name: i.name }" class="tab" :aria-current="isCurrent(i) ? 'page' : undefined">
            <PortalIcon :name="i.icon" /><span>{{ i.label }}</span>
          </router-link>
        </li>
        <li>
          <router-link :to="{ name: 'preview-client' }" class="tab"
            :aria-current="route.name === 'preview-client' ? 'page' : undefined">
            <PortalIcon name="eye" /><span>Client view</span>
          </router-link>
        </li>
      </ul>
    </nav>
  </div>
</template>
