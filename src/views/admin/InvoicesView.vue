<script setup lang="ts">
// Finance > Invoices: every client's invoices in one list. Unpaid with a follow-up date that has
// passed come first. Amounts are shown with their currency and never added across currencies.
import { ref } from 'vue';
import InvoicesPanel from '../../components/InvoicesPanel.vue';
import { useSession } from '../../stores/session';

const session = useSession();
const filter = ref<'all' | 'unpaid' | 'paid' | 'draft'>('unpaid');
const choices = [
  { key: 'unpaid', label: 'Unpaid' },
  { key: 'paid', label: 'Paid' },
  { key: 'draft', label: 'Drafts' },
  { key: 'all', label: 'All' },
] as const;
</script>

<template>
  <div class="record">
    <header class="page-head">
      <div>
        <h1>Invoices</h1>
        <p class="lead-line">Every client's invoices. Add or change one on the client's page. Unpaid with a follow-up date that has passed are listed first.</p>
      </div>
    </header>
    <div class="filter-row" role="group" aria-label="Show invoices">
      <button v-for="c in choices" :key="c.key" type="button" :class="filter === c.key ? '' : 'secondary'" :aria-pressed="filter === c.key" @click="filter = c.key">{{ c.label }}</button>
    </div>
    <section class="card" aria-label="Invoices">
      <InvoicesPanel :key="filter" :filter="filter" :can-write="session.isOwner" />
    </section>
  </div>
</template>

<style scoped>
.filter-row { display: flex; flex-wrap: wrap; gap: .5rem; margin-bottom: 1rem; }
</style>
