<script setup lang="ts">
import { onMounted, ref } from 'vue';
import PortalIcon from '../../components/PortalIcon.vue';
// Books: a read-only look at the bookkeeping app (Ledgerline), with a button that opens the full app to
// edit. The hub holds no Books login: the hub's own service reads Books with one read-only token and
// passes the numbers on. The app's address is a public setting (VITE_LEDGERLINE_URL).
import { api, ApiError } from '../../lib/api';
import { site } from '../../config/site';
import { adminApi } from '../../lib/adminApi';
import { formatDate, formatInvoiceAmount } from '../../lib/format';

interface Summary {
  from: string;
  to: string;
  transactions: number;
  money_in: string;
  money_out: string;
  net: string;
  by_category: { category: string; total: string }[];
}
interface Txn {
  id: string;
  txn_date: string;
  amount: string | number;
  payee_name: string | null;
  description_raw: string | null;
}

// One line about the hub's invoices. Amounts stay in their own currency. Left out when the invoices cannot be read.
const invoiceLine = ref('');
async function loadInvoiceLine() {
  try {
    const [inv, sug] = await Promise.all([adminApi.invoices(), adminApi.paymentSuggestions().catch(() => ({ suggestions: [] }))]);
    const unpaid = inv.invoices.filter((i) => i.status === 'sent');
    if (!unpaid.length) return void (invoiceLine.value = 'No unpaid invoices.');
    const totals = new Map<string, number>();
    for (const i of unpaid) totals.set(i.currency, (totals.get(i.currency) ?? 0) + i.amountCents);
    const sums = [...totals].map(([cur, cents]) => formatInvoiceAmount(cents, cur)).join(' and ');
    const found = sug.suggestions.length;
    invoiceLine.value = `${unpaid.length} unpaid ${unpaid.length === 1 ? 'invoice' : 'invoices'}, ${sums}.` + (found ? ` ${found} possible ${found === 1 ? 'payment' : 'payments'} found in Books to review.` : '');
  } catch {
    invoiceLine.value = '';
  }
}
void loadInvoiceLine();

const loading = ref(true);
const problem = ref('');
const summary = ref<Summary | null>(null);
const waiting = ref<Txn[]>([]);
const recent = ref<Txn[]>([]);

const iso = (d: Date) => d.toISOString().slice(0, 10);
const money = (v: string | number) => {
  const n = Number(v);
  return Number.isFinite(n) ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n) : '';
};
const who = (t: Txn) => t.payee_name || t.description_raw || 'No description';
const list = (v: unknown): Txn[] => {
  const t = (v as { transactions?: unknown })?.transactions;
  return Array.isArray(t) ? (t as Txn[]) : [];
};

const MESSAGE: Record<string, string> = {
  not_configured: 'The hub is not connected to Books yet. Add LEDGERLINE_API_URL and LEDGERLINE_API_TOKEN in the hub service settings in Cloudflare.',
  books_unavailable: 'Books did not answer. Check that its access token is still valid, then try again.',
  books_unreachable: 'Books could not be reached. Try again in a minute.',
  forbidden: 'Confirm your authenticator code to see Books.',
};

onMounted(async () => {
  const now = new Date();
  const from = iso(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)));
  try {
    const [s, w, r] = await Promise.all([
      api(`/admin/books/summary?from=${from}&to=${iso(now)}`),
      api('/admin/books/review-queue?limit=10'),
      api('/admin/books/transactions?limit=10'),
    ]);
    summary.value = s as Summary;
    waiting.value = list(w);
    recent.value = list(r);
  } catch (e) {
    problem.value = MESSAGE[e instanceof ApiError ? e.code : ''] ?? 'Books could not be loaded.';
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div>
    <section class="card" aria-label="Books">
      <p>A read-only look at Ledgerline. Nothing here can be changed; open the full app to categorize, reconcile or edit.</p>
      <p v-if="site.ledgerlineUrl">
        <a class="button-link" :href="site.ledgerlineUrl" target="_blank" rel="noopener noreferrer"><PortalIcon name="external" />Open Ledgerline to edit<span class="sr-only"> (opens in a new tab)</span></a>
      </p>
      <p v-else class="note">The address of Ledgerline is not set yet. Add it as <code>VITE_LEDGERLINE_URL</code> in the web app's settings (it must start with https://) and the button appears.</p>
    </section>

    <p v-if="loading" role="status">Loading Books…</p>
    <p v-else-if="problem" class="note" role="alert">{{ problem }}</p>
    <template v-else>
      <section v-if="summary" class="card" aria-labelledby="books-month">
        <h2 id="books-month">This month so far</h2>
        <p class="note">{{ formatDate(summary.from) }} to {{ formatDate(summary.to) }}, {{ summary.transactions }} transactions.</p>
        <dl class="books-totals">
          <div><dt>Money in</dt><dd>{{ money(summary.money_in) }}</dd></div>
          <div><dt>Money out</dt><dd>{{ money(summary.money_out) }}</dd></div>
          <div><dt>Net</dt><dd>{{ money(summary.net) }}</dd></div>
        </dl>
        <table v-if="summary.by_category.length" class="data-table">
          <caption class="sr-only">Totals by category</caption>
          <thead><tr><th scope="col">Category</th><th scope="col">Total</th></tr></thead>
          <tbody><tr v-for="c in summary.by_category.slice(0, 8)" :key="c.category"><td>{{ c.category }}</td><td>{{ money(c.total) }}</td></tr></tbody>
        </table>
      </section>

      <section class="card" aria-labelledby="books-waiting">
        <h2 id="books-waiting">Waiting for your review</h2>
        <p v-if="!waiting.length" class="note">Nothing is waiting.</p>
        <table v-else class="data-table">
          <thead><tr><th scope="col">Date</th><th scope="col">Payee</th><th scope="col">Amount</th></tr></thead>
          <tbody><tr v-for="t in waiting" :key="t.id"><td>{{ formatDate(t.txn_date) }}</td><td>{{ who(t) }}</td><td>{{ money(t.amount) }}</td></tr></tbody>
        </table>
      </section>

      <section class="card" aria-labelledby="books-recent">
        <h2 id="books-recent">Latest transactions</h2>
        <p v-if="!recent.length" class="note">No transactions yet.</p>
        <table v-else class="data-table">
          <thead><tr><th scope="col">Date</th><th scope="col">Payee</th><th scope="col">Amount</th></tr></thead>
          <tbody><tr v-for="t in recent" :key="t.id"><td>{{ formatDate(t.txn_date) }}</td><td>{{ who(t) }}</td><td>{{ money(t.amount) }}</td></tr></tbody>
        </table>
      </section>
    </template>

    <section class="card" aria-label="Invoices">
      <h2>Invoices</h2>
      <p v-if="invoiceLine">{{ invoiceLine }} <router-link :to="{ name: 'admin-accounting-invoices' }">See invoices</router-link></p>
      <p v-else>Invoices you send to clients are tracked on the <router-link :to="{ name: 'admin-accounting-invoices' }">Invoices</router-link> tab, where possible payments found in Books are confirmed.</p>
    </section>
  </div>
</template>

<style scoped>
.books-totals { display: flex; flex-wrap: wrap; gap: 1.5rem; margin: .5rem 0 1rem; }
.books-totals dt { font-size: .85rem; }
.books-totals dd { margin: 0; font-size: 1.4rem; font-weight: 600; }
</style>
