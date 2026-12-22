<script setup lang="ts">
import BaseButton from '../../ui/BaseButton.vue';
// Phones: the staff "More" tab lists the menu items that are not in the bottom bar.
import { useRouter } from 'vue-router';
import PortalIcon from '../../components/PortalIcon.vue';
import { STAFF_MORE_GROUPS } from '../../components/staffMenu';
import { useSession } from '../../stores/session';
import { useOverview } from '../../stores/overview';
import { useFavorites } from '../../stores/favorites';
import { useTeamUnread } from '../../stores/teamUnread';

const router = useRouter();
const session = useSession();
const favorites = useFavorites();
const team = useTeamUnread();
async function signOut() {
  await session.signOut();
  useOverview().clear();
  router.push({ name: 'sign-in' });
}
</script>

<template>
  <h1>More</h1>
  <section v-if="favorites.shown.length" aria-labelledby="more-favorites" class="more-group">
    <h2 id="more-favorites" class="more-heading">Favorite clients</h2>
    <ul class="more-list">
      <li v-for="f in favorites.shown" :key="f.id">
        <router-link :to="{ name: 'organization-project', params: { id: f.id } }">
          <PortalIcon name="star" /> {{ f.name }}
          <span v-if="team.byClient[f.id]" class="nav-badge">{{ team.byClient[f.id] }}<span class="sr-only"> unread</span></span>
        </router-link>
      </li>
    </ul>
  </section>
  <section v-for="g in STAFF_MORE_GROUPS" :key="g.heading" :aria-labelledby="`more-${g.heading}`" class="more-group">
    <h2 :id="`more-${g.heading}`" class="more-heading">{{ g.heading }}</h2>
    <ul class="more-list">
      <li v-for="i in g.items" :key="i.name">
        <span v-if="i.ownerOnly && !session.isOwner" class="more-disabled" aria-disabled="true"><PortalIcon :name="i.icon" /> {{ i.label }} <span class="nav-note">Owner only</span></span>
        <router-link v-else :to="{ name: i.name }"><PortalIcon :name="i.icon" /> {{ i.label }}</router-link>
      </li>
    </ul>
  </section>
  <ul class="more-list">
    <li><BaseButton type="button" variant="link" @click="signOut"><PortalIcon name="signout" /> Sign out</BaseButton></li>
  </ul>
</template>
