<script setup lang="ts">
// Messages: the project conversation. Everyone on the client team can read and write; the owner replies.
// New messages from the team count beside Messages in the menu (not in Updates); opening this page marks them seen.
import { computed, onMounted, watch } from 'vue';
import { useNotificationCount } from '../../stores/notificationCount';
import ConversationPanel from '../../components/ConversationPanel.vue';
import { site } from '../../config/site';
import { clientApi } from '../../lib/clientApi';
import { useSession } from '../../stores/session';

const session = useSession();
const count = useNotificationCount();
onMounted(async () => {
  await count.load();
  await count.readMessages();
});
// A message that arrives while the page is open is seen right away.
watch(() => count.messages, (n) => { if (n > 0) void count.readMessages(); });
const initial = computed(() => (session.me && 'displayName' in session.me && session.me.displayName ? String(session.me.displayName)[0]!.toUpperCase() : '?'));
</script>

<template>
  <h1>Messages</h1>
  <p class="hint">For questions about your project that are not about one part. Everyone on your team can read and write here. For a comment on a part you are reviewing, use that part on <router-link :to="{ name: 'project' }">Your project</router-link>.</p>
  <section class="panel" aria-label="Project messages">
    <ConversationPanel
      :load="clientApi.projectComments"
      :post="clientApi.addProjectComment"
      :owner-name="site.ownerFirstName"
      :initial="initial"
      :can-write="true"
      label="Project messages"
    />
    <p class="hint">{{ site.replyPromise }}</p>
  </section>
</template>
