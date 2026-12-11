<script setup lang="ts">
// Phones: the "More" tab lists the areas that are not in the bottom bar.
import { computed, onMounted } from 'vue';
import PortalIcon, { PATHS } from '../../components/PortalIcon.vue';
import { useActionCount } from '../../stores/actionCount';
import { useNotificationCount } from '../../stores/notificationCount';

const items: { name: string; label: string; icon: keyof typeof PATHS }[] = [
  { name: 'getting-started', label: 'Getting started', icon: 'flag' },
  { name: 'actions', label: 'Actions', icon: 'bulb' },
  { name: 'requirements', label: 'Requirements', icon: 'list' },
  { name: 'invoices', label: 'Invoices', icon: 'receipt' },
  { name: 'updates', label: 'Updates', icon: 'bell' },
  { name: 'help', label: 'Help and contact', icon: 'help' },
  { name: 'account', label: 'Your account', icon: 'user' },
];

const actionCount = useActionCount();
const notificationCount = useNotificationCount();
onMounted(() => {
  actionCount.load();
  notificationCount.load();
});
/** Counts are said in words on the row, never as a bare badge. */
const note = (name: string) =>
  name === 'actions' && actionCount.open ? `${actionCount.open} waiting`
  : name === 'updates' && notificationCount.unread ? `${notificationCount.unread} new`
  : '';
const rows = computed(() => items.map((i) => ({ ...i, note: note(i.name) })));
</script>

<template>
  <h1>More</h1>
  <ul class="more-list">
    <li v-for="i in rows" :key="i.name">
      <router-link :to="{ name: i.name }"><PortalIcon :name="i.icon" /> <span>{{ i.label }}<template v-if="i.note">, <span class="more-count">{{ i.note }}</span></template></span></router-link>
    </li>
  </ul>
</template>
