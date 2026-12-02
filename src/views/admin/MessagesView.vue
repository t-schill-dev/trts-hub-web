<script setup lang="ts">
// Messages: the shared team chat, plus a list of contacts with unread comments.
// Comments themselves are written on each contact's page, so talk about a lead
// stays with the lead. Clients never see any of this.
import { onMounted } from 'vue';
import TeamThread from '../../components/TeamThread.vue';
import { useTeamUnread } from '../../stores/teamUnread';

const unread = useTeamUnread();
onMounted(() => unread.load());
</script>

<template>
  <div class="record">
    <header class="page-head">
      <div>
        <h1>Messages</h1>
        <p class="lead-line">Team messages are only for you and your assistant. Clients never see them.</p>
      </div>
    </header>

    <section class="panel" aria-labelledby="chat">
      <h2 id="chat">Team chat</h2>
      <TeamThread label="Team chat messages" />
    </section>

    <section v-if="unread.summary?.records.length" class="panel" aria-labelledby="rec">
      <h2 id="rec">Unread comments on contacts</h2>
      <ul class="row-list">
        <li v-for="r in unread.summary.records" :key="r.organizationId">
          <span class="row-main">
            <router-link :to="{ name: 'admin-contact', params: { id: r.organizationId } }"><strong>{{ r.organizationName }}</strong></router-link>
          </span>
          <span class="tag tag-today">{{ r.unread }} unread</span>
        </li>
      </ul>
    </section>
  </div>
</template>
