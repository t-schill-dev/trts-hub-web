<script setup lang="ts">
// Settings > Claude: the connector switch. What Claude leaves for the owner to apply is on the Pipeline page.
import ClaudeReports from '../../components/ClaudeReports.vue';
import { useSession } from '../../stores/session';

const session = useSession();
</script>

<template>
  <p v-if="!session.isOwner" class="note">Only the owner can change the Claude connector.</p>
  <ClaudeReports v-else part="switch" />
</template>
