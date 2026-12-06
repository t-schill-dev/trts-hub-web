<script setup lang="ts">
import PortalIcon from '../../components/PortalIcon.vue';
// Help and contact: in the same place on every page (WCAG 2.2 Consistent help).
import { onMounted } from 'vue';
import { useOverview } from '../../stores/overview';
import { site } from '../../config/site';

const overview = useOverview();
onMounted(() => {
  if (!overview.data) overview.load();
});
</script>

<template>
  <h1>Help and contact</h1>
  <section class="panel">
    <h2>Your contact</h2>
    <template v-if="overview.data">
      <p class="contact-name">{{ overview.data.contact.name }}</p>
      <p>{{ overview.data.contact.title }}</p>
      <p><a :href="`mailto:${overview.data.contact.email}`">{{ overview.data.contact.email }}</a></p>
      <p><a class="button-link" :href="`mailto:${overview.data.contact.email}`"><PortalIcon name="mail" />Email {{ site.ownerFirstName }}</a></p>
    </template>
    <p v-else>{{ site.ownerName }}</p>
    <p>{{ site.replyPromise }}</p>
  </section>
  <section class="panel">
    <h2>How the portal works</h2>
    <ul class="plain-list">
      <li>Home always shows your one next step.</li>
      <li>Getting started lists every onboarding step and where it stands.</li>
      <li>Steps marked "Opens outside the portal" open in a new tab.</li>
      <li>You sign in with a 6-digit code sent to your email. There is no password.</li>
    </ul>
  </section>
</template>
