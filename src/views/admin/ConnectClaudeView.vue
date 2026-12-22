<script setup lang="ts">
// Approval page for the Claude connector. Claude sends the owner here; pressing Allow returns a signed link to the
// connector. Nothing is shared until the owner presses Allow.
import { ref } from 'vue';
import { useRoute } from 'vue-router';
import { adminApi } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import BaseButton from '../../ui/BaseButton.vue';

const route = useRoute();
const req = String(route.query.req ?? '');
const busy = ref(false);
const problem = ref('');

async function allow() {
  busy.value = true; problem.value = '';
  try {
    const r = await adminApi.approveConnector(req);
    window.location.assign(r.redirect);
  } catch (e) {
    problem.value = e instanceof ApiError && e.code === 'forbidden'
      ? 'Only the owner can allow this. Sign in as the owner and try again.'
      : 'We could not finish. Start again from Claude.';
    busy.value = false;
  }
}
</script>

<template>
  <main class="panel">
    <h1>Let Claude connect?</h1>
    <p>Claude would be able to read the leads you reserved for outreach and leave status reports. It cannot send email, change leads, or see anything else. Every report waits for your OK in the hub.</p>
    <p v-if="!req" class="problem" role="alert">This link is missing its request. Start again from Claude.</p>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <div class="row-actions">
      <BaseButton type="button" :disabled="busy || !req" icon="check" @click="allow">Allow</BaseButton>
      <RouterLink to="/admin/today">Not now</RouterLink>
    </div>
  </main>
</template>
