<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
import ProblemNote from './ProblemNote.vue';
import { describe } from '../lib/problems';
import BaseButton from '../ui/BaseButton.vue';
// The client's invoices, read only: label, amount with its currency, date, and Unpaid or Paid in words.
// Shown only when the owner has sent at least one. Nothing here takes a payment; the link goes to the
// owner's payment page, and a file is downloaded through Files.
import { onMounted, ref } from 'vue';
import { clientApi } from '../lib/clientApi';
import { clientFiles } from '../lib/filesApi';
import { formatCalendarDate, formatInvoiceAmount } from '../lib/format';
import type { z } from 'zod';
import type { clientInvoiceRecord } from '../contract';

type Invoice = z.infer<typeof clientInvoiceRecord>;
const invoices = ref<Invoice[]>([]);
const problem = ref('');
const helpNote = ref(false);

onMounted(async () => {
  try {
    invoices.value = (await clientApi.invoices()).invoices;
  } catch {
    invoices.value = []; // a missing list never blocks the project page
  }
});

async function open(id: string) {
  problem.value = '';
  try {
    window.open(await clientFiles.downloadUrl(id), '_blank', 'noopener');
  } catch (e) {
    const r = describe(e, PROBLEMS.invoiceOpenFailed);
    problem.value = r.text;
    helpNote.value = r.help;
  }
}
</script>

<template>
  <section v-if="invoices.length" class="panel" aria-labelledby="invoices-h">
    <h2 id="invoices-h">Invoices</h2>
    <ProblemNote :text="problem" :help="helpNote" />
    <ul class="client-invoices">
      <li v-for="i in invoices" :key="i.id">
        <span class="inv-main">
          <strong>{{ i.label }}</strong>
          <span v-if="i.deliverableTitle" class="row-sub">{{ i.deliverableTitle }}</span>
          <span class="row-sub">Sent {{ formatCalendarDate(i.sentOn) }}<template v-if="i.status === 'paid' && i.paidOn"> · Paid {{ formatCalendarDate(i.paidOn) }}</template></span>
        </span>
        <strong class="inv-amount">{{ formatInvoiceAmount(i.amountCents, i.currency) }}</strong>
        <span :class="['tag', i.status === 'paid' ? 'tag-done' : 'tag-waiting']">{{ i.status === 'paid' ? 'Paid' : 'Unpaid' }}</span>
        <span class="inv-open">
          <a v-if="i.link && i.status !== 'paid'" :href="i.link" target="_blank" rel="noopener noreferrer">Open invoice</a>
          <BaseButton v-if="i.document" type="button" class="link-button" @click="open(i.document.id)" title="Open the Files page to download your invoice">Download invoice<span class="sr-only">: {{ i.document.name }}</span></BaseButton>
        </span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.client-invoices { list-style: none; margin: 0; padding: 0; }
.client-invoices li { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: .35rem 1rem; align-items: start; padding: .75rem 0; border-top: 1px solid var(--row-line); }
.client-invoices li:first-child { border-top: 0; }
.inv-main { display: grid; gap: .1rem; }
.inv-amount { white-space: nowrap; }
.inv-open { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: .5rem 1rem; }
.link-button { background: none; border: 0; padding: 0; color: var(--link, inherit); text-decoration: underline; font: inherit; cursor: pointer; min-height: 44px; }
.link-button:hover:not(:disabled) { background: none; color: inherit; }
@media (max-width: 767px) { .client-invoices li { grid-template-columns: minmax(0, 1fr) auto; } }
</style>
