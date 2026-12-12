<script setup lang="ts">
import BaseInput from '../ui/BaseInput.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseButton from '../ui/BaseButton.vue';
// Invoices for staff. On the client page it is one client's list with "Add an invoice"; on Finance >
// Invoices it is every client's, filtered. Amounts are typed in dollars and kept as cents with a
// currency (US or Canadian dollars), never converted. The owner writes; the assistant only reads.
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import { matchesSearch } from '../lib/useListFilters';
import { formatCalendarDate, formatInvoiceAmount, parseAmountCents } from '../lib/format';
import type { z } from 'zod';
import type { invoiceRecord } from '../contract';

type Invoice = z.infer<typeof invoiceRecord>;
type Project = { id: string; name: string };
const props = defineProps<{ organizationId?: string; projects?: Project[]; canWrite: boolean; filter?: 'all' | 'unpaid' | 'paid' | 'draft'; /** Lower-cased search text (the list's ?q=): matches client, project, label. */ needle?: string }>();

const invoices = ref<Invoice[] | null>(null);
const problem = ref('');
const busy = ref(false);
const adding = ref(false);
const form = ref({ label: '', amount: '', currency: 'USD' as 'USD' | 'CAD', link: '', followUpOn: '' });
const formProblem = ref('');

async function load() {
  problem.value = '';
  try {
    invoices.value = (await adminApi.invoices(props.organizationId)).invoices;
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load the invoices. Please reload.';
  }
}
onMounted(load);

const shown = computed(() => {
  const all = invoices.value ?? [];
  const f = props.filter ?? 'all';
  const byStatus = f === 'all' ? all : f === 'unpaid' ? all.filter((i) => i.status === 'sent') : all.filter((i) => i.status === (f === 'paid' ? 'paid' : 'draft'));
  return props.needle ? byStatus.filter((i) => matchesSearch(props.needle!, i.organizationName, i.projectName, i.label)) : byStatus;
});
const statusWord = (i: Invoice) => (i.status === 'draft' ? 'Draft' : i.status === 'sent' ? 'Unpaid' : 'Paid');
const tone = (i: Invoice) => (i.overdue ? 'overdue' : i.status === 'paid' ? 'done' : i.status === 'sent' ? 'waiting' : 'later');
const project = computed(() => props.projects?.[0]);

async function run(action: () => Promise<unknown>) {
  busy.value = true;
  problem.value = '';
  try {
    await action();
    await load();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please try again.';
  } finally {
    busy.value = false;
  }
}
const setStatus = (i: Invoice, status: 'sent' | 'paid') => run(() => adminApi.setInvoiceStatus(i.id, status));
const remove = (i: Invoice) => run(() => adminApi.removeInvoice(i.id));
const setFollowUp = (i: Invoice, value: string) =>
  run(() => adminApi.updateInvoice(i.id, { label: i.label, amountCents: i.amountCents, currency: i.currency, deliverableId: i.deliverableId, documentId: i.document?.id ?? null, link: i.link, followUpOn: value || null }));

async function add() {
  formProblem.value = '';
  const cents = parseAmountCents(form.value.amount);
  if (!form.value.label.trim()) return void (formProblem.value = 'Give the invoice a label, for example "Deposit (25%)".');
  if (cents === null) return void (formProblem.value = 'Enter the amount as a number, for example 1250 or 1250.50.');
  if (form.value.link.trim() && !/^https:\/\//.test(form.value.link.trim())) return void (formProblem.value = 'The link must start with https://');
  if (!project.value) return;
  busy.value = true;
  try {
    await adminApi.addInvoice(project.value.id, {
      label: form.value.label.trim(), amountCents: cents, currency: form.value.currency,
      link: form.value.link.trim() || null, followUpOn: form.value.followUpOn || null,
    });
    form.value = { label: '', amount: '', currency: form.value.currency, link: '', followUpOn: '' };
    adding.value = false;
    await load();
  } catch (e) {
    formProblem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please try again.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="invoices">
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-if="!invoices && !problem" role="status">Loading…</p>
    <p v-else-if="invoices && !shown.length" class="hint">No invoices here yet.</p>
    <ul v-else-if="invoices" class="row-list invoice-list">
      <li v-for="i in shown" :key="i.id" class="invoice-row">
        <span class="row-main">
          <strong>{{ i.label }}</strong>
          <span class="row-sub">
            <template v-if="!organizationId">{{ i.organizationName }} · </template>{{ i.projectName }}<template v-if="i.deliverableTitle"> · {{ i.deliverableTitle }}</template>
          </span>
          <span class="row-sub">
            <template v-if="i.sentOn">Sent {{ formatCalendarDate(i.sentOn) }}</template><template v-else>Not sent</template>
            <template v-if="i.paidOn"> · Paid {{ formatCalendarDate(i.paidOn) }}</template>
            <template v-if="i.followUpOn && i.status === 'sent'"> · Follow up {{ formatCalendarDate(i.followUpOn) }}<template v-if="i.overdue"> (overdue)</template></template>
          </span>
          <span v-if="i.link || i.document" class="row-sub">
            <a v-if="i.link" :href="i.link" target="_blank" rel="noopener noreferrer">Payment link</a>
            <template v-if="i.link && i.document"> · </template>
            <template v-if="i.document">File: {{ i.document.name }}</template>
          </span>
        </span>
        <span class="invoice-money"><strong>{{ formatInvoiceAmount(i.amountCents, i.currency) }}</strong></span>
        <span :class="['tag', `tag-${tone(i)}`]">{{ i.overdue ? 'Overdue' : statusWord(i) }}</span>
        <span v-if="canWrite" class="invoice-actions">
          <BaseButton v-if="i.status === 'draft'" type="button" variant="secondary" :disabled="busy" @click="setStatus(i, 'sent')" icon="send">Mark sent</BaseButton>
          <BaseButton v-if="i.status === 'sent'" type="button" variant="secondary" :disabled="busy" @click="setStatus(i, 'paid')" icon="check">Mark paid</BaseButton>
          <BaseButton v-if="i.status === 'paid'" type="button" variant="secondary" :disabled="busy" @click="setStatus(i, 'sent')" icon="undo">Mark unpaid</BaseButton>
          <label v-if="i.status === 'sent'" class="inline-field">Follow up
            <BaseInput type="date" :value="i.followUpOn ?? ''" :disabled="busy" @change="setFollowUp(i, ($event.target as HTMLInputElement).value)" />
          </label>
          <BaseButton v-if="i.status === 'draft'" type="button" variant="secondary" :disabled="busy" @click="remove(i)" icon="trash">Remove draft</BaseButton>
        </span>
      </li>
    </ul>

    <template v-if="canWrite && project">
      <BaseButton v-if="!adding" type="button" variant="secondary" @click="adding = true" icon="plus">Add invoice</BaseButton>
      <form v-else class="invoice-form" novalidate @submit.prevent="add">
        <p class="hint">Saved as a draft. Add a payment link, then mark it sent when you have sent it to the client. To send an invoice file, add it in Files under Invoices first.</p>
        <label>Label<BaseInput v-model="form.label" type="text" maxlength="120" placeholder="Deposit (25%)" /></label>
        <div class="field-pair-row">
          <label>Amount<BaseInput v-model="form.amount" type="text" inputmode="decimal" placeholder="1250.00" /></label>
          <label>Currency
            <BaseSelect v-model="form.currency"><option value="USD">US dollars (USD)</option><option value="CAD">Canadian dollars (CAD)</option></BaseSelect>
          </label>
        </div>
        <label>Payment link (optional)<BaseInput v-model="form.link" type="url" /></label>
        <label>Follow up on (optional)<BaseInput v-model="form.followUpOn" type="date" /></label>
        <p v-if="formProblem" class="problem" role="alert">{{ formProblem }}</p>
        <div class="button-row">
          <BaseButton type="submit" :disabled="busy" icon="check">Save draft</BaseButton>
          <BaseButton type="button" variant="secondary" :disabled="busy" @click="adding = false" icon="close">Cancel</BaseButton>
        </div>
      </form>
    </template>
  </div>
</template>

<style scoped>
.invoice-row { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: .5rem 1rem; align-items: start; }
.invoice-money { white-space: nowrap; }
.invoice-actions { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: .5rem 1rem; align-items: center; }
.inline-field { display: inline-flex; align-items: center; gap: .5rem; }
.field-pair-row { display: flex; flex-wrap: wrap; gap: .75rem 1rem; }
.invoice-form { display: grid; gap: .75rem; max-width: 32rem; margin-top: .75rem; }
@media (max-width: 767px) { .invoice-row { grid-template-columns: minmax(0, 1fr) auto; } }
</style>
