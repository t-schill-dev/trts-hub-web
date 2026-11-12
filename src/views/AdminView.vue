<script setup lang="ts">
import { useSession } from '../stores/session';
const session = useSession();
</script>

<template>
  <section class="card">
    <h1>Admin</h1>
    <p v-if="session.me?.needsSecondStep" role="status">
      Admin access needs your authenticator code as a second step. That step is the next piece to build,
      so admin data stays closed until then.
    </p>
    <p v-else>Signed in with both steps. The client list comes in Phase 2.</p>
  </section>
</template>
