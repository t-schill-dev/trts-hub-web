<script setup lang="ts">
// Requirements: what the client wants built or changed, with its status in words and a discussion on each.
// A change request waits for the one named approver. Work counts as authorized only after approval.
import RequirementsPanel from '../../components/RequirementsPanel.vue';
import { site } from '../../config/site';
</script>

<template>
  <h1>Requirements</h1>
  <p class="hint">What you want built or changed. {{ site.ownerFirstName }} reads each one and marks it. Small changes and things already included just go ahead. A bigger change becomes a change request: you see the extra time and price, and the person named to approve changes decides before any work starts.</p>
  <section class="panel" aria-label="Requirements">
    <RequirementsPanel mode="client" />
  </section>
</template>
