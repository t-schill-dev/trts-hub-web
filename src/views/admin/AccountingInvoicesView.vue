<script setup lang="ts">
// Accounting > Invoices: every client's invoices in one list, the staff side of the client's Invoices list. Unpaid with a follow-up date that has
// passed come first. Amounts are shown with their currency and never added across currencies.
// Filters (search, status) live in the address: ?q=, ?status=unpaid|paid|draft|all.
import FilterBar from '../../components/FilterBar.vue';
import InvoicesPanel from '../../components/InvoicesPanel.vue';
import { useListFilters } from '../../lib/useListFilters';
import { useSession } from '../../stores/session';

const session = useSession();
const filters = useListFilters({ status: 'unpaid' });
const STATUS = [
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'paid', label: 'Paid' },
  { value: 'draft', label: 'Drafts' },
  { value: 'all', label: 'All' },
];
const asFilter = (v: string) => (['unpaid', 'paid', 'draft', 'all'].includes(v) ? (v as 'unpaid' | 'paid' | 'draft' | 'all') : 'unpaid');
</script>

<template>
  <div>
    <p class="lead-line lead-line-after">Every client's invoices. Add one on the client's page; mark it sent or paid here or there. Unpaid invoices with a follow-up date that has passed are listed first. Each shows its own currency; totals are never added across currencies.</p>
    <FilterBar :filters="filters" label="invoices" placeholder="Client, project or invoice" :status="{ label: 'Show', options: STATUS }" />
    <section aria-label="Invoices">
      <InvoicesPanel :filter="asFilter(filters.values.status)" :needle="filters.needle.value" :can-write="session.isOwner" can-confirm />
    </section>
  </div>
</template>
