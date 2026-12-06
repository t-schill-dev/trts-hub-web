<script setup lang="ts">
import BaseButton from '../../ui/BaseButton.vue';
// Phones: the staff "More" tab lists the menu items that are not in the bottom bar.
import { useRouter } from 'vue-router';
import PortalIcon from '../../components/PortalIcon.vue';
import { STAFF_MORE } from '../../components/staffMenu';
import { useSession } from '../../stores/session';
import { useOverview } from '../../stores/overview';

const router = useRouter();
const session = useSession();
async function signOut() {
  await session.signOut();
  useOverview().clear();
  router.push({ name: 'sign-in' });
}
</script>

<template>
  <h1>More</h1>
  <ul class="more-list">
    <li v-for="i in STAFF_MORE" :key="i.name">
      <router-link :to="{ name: i.name }"><PortalIcon :name="i.icon" /> {{ i.label }}</router-link>
    </li>
    <li><BaseButton type="button" variant="link" @click="signOut"><PortalIcon name="signout" /> Sign out</BaseButton></li>
  </ul>
</template>
