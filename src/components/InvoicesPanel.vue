<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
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
import SortTh from './SortTh.vue';
import { compareValues, useColumnSort } from '../lib/useColumnSort';
import { formatCalendarDate, formatInvoiceAmount, parseAmountCents } from '../lib/format';
import type { z } from 'zod';
import type { invoiceRecord, paymentSuggestion } from '../contract';

type Invoice = z.infer<typeof invoiceRecord>;
type Suggestion = z.infer<typeof paymentSuggestion>;
type Project = { id: string; name: string };
const props = defineProps<{ organizationId?: string; projects?: Project[]; canWrite: boolean; /** Staff who do the accounting may confirm a found payment; only the owner may say Not a match. */ canConfirm?: boolean; filter?: 'all' | 'unpaid' | 'paid' | 'draft'; /** Lower-cased search text (the list's ?q=): matches client, project, label. */ needle?: string }>();

const invoices = ref<Invoice[] | null>(null);
const problem = ref('');
const busy = ref(false);
const adding = ref(false);
const form = ref({ label: '', amount: '', currency: 'USD' as 'USD' | 'CAD', link: '', followUpOn: '' });
const formProblem = ref('');
// Deposits in Books that probably paid an unpaid invoice. All staff see them; staff who do the accounting confirm, only the owner dismisses.
const suggestions = ref<Suggestion[]>([]);
const checkNote = ref('');
const suggestionFor = (i: Invoice) => suggestions.value.find((s) => s.invoiceId === i.id);

async function load() {
  problem.value = '';
  try {
    invoices.value = (await adminApi.invoices(props.organizationId)).invoices;
    // A suggestion is a bonus: the list still works when it cannot be read.
    suggestions.value = await adminApi.paymentSuggestions().then((r) => r.suggestions, () => []);
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load the invoices. Please reload.';
  }
}
onMounted(load);

type SortKey = 'label' | 'client' | 'project' | 'amount' | 'status' | 'sent' | 'paid' | 'follow';
const sort = useColumnSort<SortKey>();
const shown = computed(() => {
  const all = invoices.value ?? [];
  const f = props.filter ?? 'all';
  const byStatus = f === 'all' ? all : f === 'unpaid' ? all.filter((i) => i.status === 'sent') : all.filter((i) => i.status === (f === 'paid' ? 'paid' : 'draft'));
  const list = props.needle ? byStatus.filter((i) => matchesSearch(props.needle!, i.organizationName, i.projectName, i.label)) : byStatus;
  const k = sort.key.value;
  if (!k) return list;
  const val = (i: Invoice): string | number | null =>
    k === 'label' ? i.label : k === 'client' ? i.organizationName : k === 'project' ? i.projectName : k === 'amount' ? i.amountCents : k === 'status' ? (i.overdue ? 'Overdue' : statusWord(i)) : k === 'sent' ? i.sentOn : k === 'paid' ? i.paidOn : i.followUpOn;
  return list.map((i, n) => ({ i, n })).sort((a, b) => compareValues(val(a.i), val(b.i), sort.dir.value) || a.n - b.n).map((x) => x.i);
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
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.saveFailed;
  } finally {
    busy.value = false;
  }
}
const setStatus = (i: Invoice, status: 'sent' | 'paid') => run(() => adminApi.setInvoiceStatus(i.id, status));
const decide = (s: Suggestion, decision: 'confirm' | 'dismiss') => run(() => adminApi.decidePaymentSuggestion(s.id, decision));
async function checkNow() {
  checkNote.value = '';
  await run(async () => {
    try {
      const r = await adminApi.checkPayments();
      checkNote.value = r.suggested ? `Found ${r.suggested} possible payment${r.suggested === 1 ? '' : 's'}.` : 'No new matching payments in Books.';
    } catch (e) {
      checkNote.value = e instanceof ApiError && e.code === 'nothing_to_check' ? 'No unpaid invoices to check.' : 'Books could not be reached. Try again later.';
    }
  });
}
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
    formProblem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.saveFailed;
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
    <div v-else-if="invoices" class="data-wrap">
      <table class="data-table invoice-table">
        <caption class="sr-only">Invoices</caption>
        <thead>
          <tr>
            <SortTh label="Invoice" :sorted="sort.ariaSort('label')" @sort="sort.click('label')" />
            <SortTh v-if="!organizationId" label="Client" :sorted="sort.ariaSort('client')" @sort="sort.click('client')" />
            <SortTh label="Project" :sorted="sort.ariaSort('project')" @sort="sort.click('project')" />
            <SortTh class="num" label="Amount" :sorted="sort.ariaSort('amount')" @sort="sort.click('amount', 'desc')" />
            <SortTh label="Status" :sorted="sort.ariaSort('status')" @sort="sort.click('status')" />
            <SortTh label="Sent" :sorted="sort.ariaSort('sent')" @sort="sort.click('sent', 'desc')" />
            <SortTh label="Paid" :sorted="sort.ariaSort('paid')" @sort="sort.click('paid', 'desc')" />
            <SortTh label="Follow up" :sorted="sort.ariaSort('follow')" @sort="sort.click('follow')" />
            <th scope="col">Link or file</th>
            <th v-if="canWrite" scope="col"><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="i in shown" :key="i.id" class="invoice-row">
            <th scope="row"><strong>{{ i.label }}</strong></th>
            <td v-if="!organizationId">{{ i.organizationName }}</td>
            <td>{{ i.projectName }}<span v-if="i.deliverableTitle" class="cell-sub"> · {{ i.deliverableTitle }}</span></td>
            <td class="num"><strong>{{ formatInvoiceAmount(i.amountCents, i.currency) }}</strong></td>
            <td><span :class="['tag', `tag-${tone(i)}`]">{{ i.overdue ? 'Overdue' : statusWord(i) }}</span></td>
            <td>{{ i.sentOn ? formatCalendarDate(i.sentOn) : 'Not sent' }}</td>
            <td>{{ i.paidOn ? formatCalendarDate(i.paidOn) : '' }}</td>
            <td>
              <template v-if="i.followUpOn && i.status === 'sent'">{{ formatCalendarDate(i.followUpOn) }}<span v-if="i.overdue"> (overdue)</span></template>
              <label v-if="canWrite && i.status === 'sent'" class="inline-field">
                <span class="sr-only">Follow up for {{ i.label }}</span>
                <BaseInput type="date" :value="i.followUpOn ?? ''" :disabled="busy" @change="setFollowUp(i, ($event.target as HTMLInputElement).value)" />
              </label>
            </td>
            <td>
              <a v-if="i.link" :href="i.link" target="_blank" rel="noopener noreferrer">Payment link</a>
              <template v-if="i.link && i.document"> · </template>
              <template v-if="i.document">{{ i.document.name }}</template>
              <p v-if="suggestionFor(i)" class="payment-suggestion" :data-strength="suggestionFor(i)!.strength">
                <strong>{{ suggestionFor(i)!.strength === 'strong' ? 'Payment found:' : 'Possible payment:' }}</strong>
                {{ formatInvoiceAmount(suggestionFor(i)!.amountCents, i.currency) }} on {{ formatCalendarDate(suggestionFor(i)!.txnDate) }}<template v-if="suggestionFor(i)!.payee">, {{ suggestionFor(i)!.payee }}</template>.
                <span class="cell-sub">{{ suggestionFor(i)!.reasons.join('. ') }}.</span>
                <span v-if="canWrite || canConfirm" class="button-row">
                  <BaseButton type="button" variant="secondary" :disabled="busy" @click="decide(suggestionFor(i)!, 'confirm')" icon="check">Confirm paid on that date</BaseButton>
                  <BaseButton v-if="canWrite" type="button" variant="secondary" :disabled="busy" @click="decide(suggestionFor(i)!, 'dismiss')" icon="close">Not a match</BaseButton>
                </span>
              </p>
            </td>
            <td v-if="canWrite" class="invoice-actions">
              <BaseButton v-if="i.status === 'draft'" type="button" variant="secondary" :disabled="busy" @click="setStatus(i, 'sent')" icon="send" icon-only title="Mark sent">Mark sent</BaseButton>
              <BaseButton v-if="i.status === 'sent'" type="button" variant="secondary" :disabled="busy" @click="setStatus(i, 'paid')" icon="check" icon-only title="Mark paid">Mark paid</BaseButton>
              <BaseButton v-if="i.status === 'paid'" type="button" variant="secondary" :disabled="busy" @click="setStatus(i, 'sent')" icon="undo" icon-only title="Mark unpaid">Mark unpaid</BaseButton>
              <BaseButton v-if="i.status === 'draft'" type="button" variant="secondary" :disabled="busy" @click="remove(i)" icon="trash" icon-only title="Remove draft">Remove draft</BaseButton>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="canWrite && !organizationId" class="button-row">
      <BaseButton type="button" variant="secondary" :disabled="busy" @click="checkNow" icon="refresh">Check Books for payments</BaseButton>
      <span v-if="checkNote" role="status" class="hint">{{ checkNote }}</span>
    </div>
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
.payment-suggestion { margin: .5rem 0 0; padding: .5rem .75rem; border-left: 3px solid var(--color-border, #bbb); }
.payment-suggestion[data-strength='strong'] { border-left-color: var(--color-success, #2a7a4b); }
.payment-suggestion .button-row { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .4rem; }
.invoice-actions { display: flex; gap: .5rem; align-items: center; }
.inline-field { display: inline-flex; align-items: center; margin: 0; }
.inline-field input { min-height: 32px; padding: 0 .5rem; }
.field-pair-row { display: flex; flex-wrap: wrap; gap: .75rem 1rem; }
.invoice-form { display: grid; gap: .75rem; max-width: 32rem; margin-top: .75rem; }
</style>
