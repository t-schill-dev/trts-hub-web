<script setup lang="ts">
// Phones: the "More" tab lists the areas that are not in the bottom bar.
import PortalIcon, { PATHS } from '../../components/PortalIcon.vue';

const items: { name: string; label: string; icon: keyof typeof PATHS }[] = [
  { name: 'getting-started', label: 'Getting started', icon: 'flag' },
  { name: 'actions', label: 'Actions', icon: 'bulb' },
  { name: 'requirements', label: 'Requirements', icon: 'list' },
  { name: 'invoices', label: 'Invoices', icon: 'receipt' },
  { name: 'updates', label: 'Updates', icon: 'bell' },
  { name: 'help', label: 'Help and contact', icon: 'help' },
  { name: 'account', label: 'Your account', icon: 'user' },
];
</script>

<template>
  <h1>More</h1>
  <ul class="more-list">
    <li v-for="i in items" :key="i.name">
      <router-link :to="{ name: i.name }"><PortalIcon :name="i.icon" /> {{ i.label }}</router-link>
    </li>
  </ul>
</template>
