<script setup lang="ts">
// Ask Claude stays on its Coming soon page until the API key is set on the server; then the real page opens by itself.
import { onMounted, ref } from 'vue';
import AskClaudeView from './AskClaudeView.vue';
import StaffComingSoonView from './StaffComingSoonView.vue';
import { adminApi } from '../../lib/adminApi';

const state = ref<'loading' | 'on' | 'off'>('loading');
onMounted(async () => {
  try {
    state.value = (await adminApi.aiStart()).configured ? 'on' : 'off';
  } catch {
    state.value = 'off';
  }
});
</script>

<template>
  <AskClaudeView v-if="state === 'on'" />
  <StaffComingSoonView v-else-if="state === 'off'" area="ask" />
  <p v-else role="status">Loading…</p>
</template>
