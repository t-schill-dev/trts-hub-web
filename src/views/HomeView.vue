<script setup lang="ts">
import { useSession } from '../stores/session';
const session = useSession();
</script>

<template>
  <section class="card">
    <h1>Welcome<span v-if="session.me?.displayName">, {{ session.me.displayName }}</span></h1>
    <h2>Your next step</h2>
    <p>Your project space is being set up. There is nothing you need to do yet.</p>
    <p>When there is something for you, it will show up here as one clear step.</p>
  </section>
</template>
