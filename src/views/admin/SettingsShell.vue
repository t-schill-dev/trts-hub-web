<script setup lang="ts">
// Settings: one page title, the bar of settings pages on top, and the chosen page below it
// (DESIGN.md, "Section bar"). Each page keeps its own address.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import SectionBar from '../../components/SectionBar.vue';
import BaseBreadcrumb from '../../ui/BaseBreadcrumb.vue';

const route = useRoute();
const ITEMS = [
  { key: 'admin-templates', label: 'Templates' },
  { key: 'admin-team', label: 'Team and roles' },
  { key: 'admin-security', label: 'Sign-in security' },
  { key: 'admin-follow-up-timing', label: 'Follow-up timing' },
  { key: 'admin-automations', label: 'Automations' },
  { key: 'admin-signatures', label: 'Email signatures' },
  { key: 'admin-claude', label: 'Claude' },
  { key: 'admin-settings-later', label: 'Coming later' },
];
const items = ITEMS.map((i) => ({ key: i.key, label: i.label, to: { name: i.key } }));
const current = computed(() => String(route.name));
const crumbs = computed(() => [{ label: 'Settings', to: { name: 'admin-templates' } }, { label: ITEMS.find((i) => i.key === current.value)?.label ?? 'Settings' }]);
</script>

<template>
  <div class="record">
    <BaseBreadcrumb :items="crumbs" />
    <header class="page-head">
      <h1>Settings</h1>
    </header>
    <SectionBar :items="items" :current="current" label="Settings pages" />
    <router-view />
  </div>
</template>
