<script setup lang="ts">
// Requirements: what the client wants built or changed, with its status in words and a discussion on each.
// A change request waits for the one named approver. Work counts as authorized only after approval.
import RequirementsPanel from '../../components/RequirementsPanel.vue';
import { site } from '../../config/site';
</script>

<template>
  <h1>Requirements</h1>
  <p class="hint req-intro">Tell {{ site.ownerFirstName }} what you want built or changed, and each one gets a status. A bigger change needs your approver to say yes before any work starts.</p>
  <section class="panel" aria-label="Requirements">
    <RequirementsPanel mode="client" />
  </section>
</template>

<style scoped>
.req-intro { margin-bottom: 1.25rem; }
</style>
