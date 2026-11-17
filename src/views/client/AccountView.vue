<script setup lang="ts">
import { useRouter } from 'vue-router';
import { useSession } from '../../stores/session';
import { useOverview } from '../../stores/overview';

const session = useSession();
const overview = useOverview();
const router = useRouter();

async function signOut() {
  await session.signOut();
  overview.clear();
  router.push({ name: 'sign-in' });
}
</script>

<template>
  <h1>Your account</h1>
  <section class="panel">
    <dl class="facts-list">
      <dt>Name</dt>
      <dd>{{ session.me?.displayName || 'Not added yet' }}</dd>
      <dt>Email</dt>
      <dd>{{ session.me?.email }}</dd>
    </dl>
    <p class="hint">You are signed out after 30 minutes without activity.</p>
    <button type="button" @click="signOut">Sign out</button>
  </section>
</template>
