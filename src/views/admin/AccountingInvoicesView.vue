<script setup lang="ts">
import BaseButton from '../../ui/BaseButton.vue';
// Accounting > Invoices: every client's invoices in one list, the staff side of the client's Invoices list. Unpaid with a follow-up date that has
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
  <div>
    <p class="lead-line">Every client's invoices. Add one on the client's page; mark it sent or paid here or there. Unpaid invoices with a follow-up date that has passed are listed first. Each shows its own currency; totals are never added across currencies.</p>
    <div class="filter-row" role="group" aria-label="Show invoices">
      <BaseButton v-for="c in choices" :key="c.key" type="button" :class="filter === c.key ? '' : 'secondary'" :aria-pressed="filter === c.key" @click="filter = c.key">{{ c.label }}</BaseButton>
    </div>
    <section class="card" aria-label="Invoices">
      <InvoicesPanel :key="filter" :filter="filter" :can-write="session.isOwner" />
    </section>
  </div>
</template>

<style scoped>
.filter-row { display: flex; flex-wrap: wrap; gap: .5rem; margin-bottom: 1rem; }
</style>
