<script setup lang="ts">
import BaseInput from '../../ui/BaseInput.vue';
import BaseButton from '../../ui/BaseButton.vue';
import FilterBoxes from '../../components/FilterBoxes.vue';
import { computed, onMounted, reactive, ref } from 'vue';
import { adminApi } from '../../lib/adminApi';
import type { ReportName } from '../../contract';
import { downloadReport, periodDates } from '../../lib/reportDownload';
import { formatMoney } from '../../lib/format';
import FilterMenu from '../../components/FilterMenu.vue';
import { useSession } from '../../stores/session';
import '../../preview/preview.css';

// Reports are for money and records, mostly for tax time: revenue by month, invoices, closed deals, clients and
// projects. Pipeline lists (open deals, quiet leads, overdue, sources, contacts) are exported from the Funnel page.
const session = useSession();

type Card = { name: ReportName; title: string; text: string; range?: string };
const CARDS: Card[] = [
  { name: 'invoices', title: 'Invoices', text: 'One row per invoice with amount, status, dates and days past the follow-up date.', range: 'Sent between' },
  { name: 'revenue_by_month', title: 'Revenue by month', text: 'New, won and lost deals and their value, month by month.', range: 'Months between' },
  { name: 'closed_deals', title: 'Closed deals', text: 'Won and lost deals with value, closed date, lost reason and days to close.', range: 'Closed between' },
  { name: 'clients', title: 'Clients', text: 'One row per client: phase, who has the ball, open and overdue steps, people, last sign-in.' },
  { name: 'projects', title: 'Projects', text: 'One row per project: steps, deliverables in review, requirements, change requests, invoices outstanding.', range: 'Started between' },
];

// ---- the period. It starts on last year, which is what a tax return usually needs.
const thisYear = new Date().getFullYear();
const year = ref<number | null>(thisYear - 1);
const periodItems = [
  { key: thisYear - 1 as number | null, label: String(thisYear - 1) },
  { key: thisYear as number | null, label: String(thisYear) },
  { key: thisYear - 2 as number | null, label: String(thisYear - 2) },
  { key: null as number | null, label: 'All time' },
];
const range = reactive({ from: '', to: '' });
function applyYear() {
  const p = periodDates(year.value, null);
  range.from = p.from ?? ''; range.to = p.to ?? '';
}
applyYear();
function pickYear(y: number | null) { year.value = y; applyYear(); }
const customDates = computed(() => !!year.value && (range.from !== `${year.value}-01-01` || range.to !== `${year.value}-12-31`));

// ---- revenue by month, shown here and exported below. Won deals count on the day they were won.
type Revenue = Awaited<ReturnType<typeof adminApi.crmRevenue>>;
const revenue = ref<Revenue | null>(null);
const loadProblem = ref('');
const monthName = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
onMounted(async () => {
  if (!session.isOwner) return;
  try { revenue.value = await adminApi.crmRevenue(); } catch { loadProblem.value = 'We could not load the revenue. Please reload.'; }
});
const months = computed(() => (revenue.value?.months ?? []).filter((m) =>
  (!range.from || m.month >= range.from.slice(0, 7)) && (!range.to || m.month <= range.to.slice(0, 7))));
const sum = (f: (m: Revenue['months'][number]) => number) => months.value.reduce((n, m) => n + f(m), 0);

const busy = ref('');
const done = ref('');
const problem = ref('');
async function download(card: Card) {
  busy.value = card.name; done.value = ''; problem.value = '';
  const res = await downloadReport(card.name, card.range ? { from: range.from || undefined, to: range.to || undefined } : {});
  if (res.ok) done.value = `${card.title} downloaded.`; else problem.value = res.message;
  busy.value = '';
}
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Reports</h1>
      <p class="lead-line">What you need for your taxes and your accountant: revenue, invoices, closed deals, clients and projects. Open deals, quiet leads, overdue items and sources are on the Funnel page.</p>
    </div>
  </div>
  <p v-if="!session.isOwner" class="note">Only the owner can download reports.</p>
  <template v-else>
    <FilterMenu :active="(year !== thisYear - 1 || customDates) ? 1 : 0">
      <div class="fm-group"><span id="period-label" class="fm-label">Period</span>
        <FilterBoxes label="Period" :items="periodItems" :selected="(k) => year === k && !customDates" @pick="pickYear" /></div>
      <div class="fm-group"><span class="fm-label">Dates</span>
        <div class="period-dates">
          <label for="period-from">From</label><BaseInput id="period-from" v-model="range.from" type="date" />
          <label for="period-to">To</label><BaseInput id="period-to" v-model="range.to" type="date" />
        </div></div>
    </FilterMenu>
    <p class="hint">The period fills the dates of every report that has them. You can change the dates by hand. Dates are US Eastern time.</p>
    <p v-if="problem || loadProblem" class="problem" role="alert">{{ problem || loadProblem }}</p>
    <p v-if="done" class="ok" role="status">{{ done }}</p>

    <section v-if="revenue" class="card wide-card" aria-labelledby="rev">
      <h2 id="rev">Revenue by month</h2>
      <p class="hint">Won deals count on the day they were won. Lost deals show what was not won.</p>
      <div class="rev-totals">
        <div><strong class="big">{{ formatMoney(sum((m) => m.wonValue)) }}</strong><span>won in this period ({{ sum((m) => m.wonCount) }} deals)</span></div>
        <div><strong class="big">{{ formatMoney(sum((m) => m.lostValue)) }}</strong><span>lost in this period ({{ sum((m) => m.lostCount) }} deals)</span></div>
        <div><strong class="big">{{ formatMoney(revenue.openValue) }}</strong><span>still open in Qualified and Proposal</span></div>
      </div>
      <p v-if="!months.length" class="note">No won or lost deals in this period.</p>
      <div v-else class="table-wrap">
        <table class="scroll-table">
          <caption class="sr-only">Revenue by month</caption>
          <thead><tr><th>Month</th><th>Won</th><th>Won value</th><th>Lost</th><th>Lost value</th></tr></thead>
          <tbody>
            <tr v-for="m in months" :key="m.month">
              <td data-label="Month"><strong>{{ monthName(m.month) }}</strong></td>
              <td data-label="Won">{{ m.wonCount }}</td><td data-label="Won value">{{ formatMoney(m.wonValue) }}</td>
              <td data-label="Lost">{{ m.lostCount }}</td><td data-label="Lost value">{{ formatMoney(m.lostValue) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="revenue.wonWithoutValue" class="hint">{{ revenue.wonWithoutValue }} Won {{ revenue.wonWithoutValue === 1 ? 'deal has' : 'deals have' }} no value, so they count as $0. Add the value on the contact record before you file.</p>
    </section>

    <section class="report-group" aria-labelledby="dl">
      <h2 id="dl">Download as CSV</h2>
      <p class="hint">Opens in Excel, Numbers and Google Sheets. Each file is built when you ask and is not kept on the server. Private notes are never included, and each download is written to the activity log. A report can hold up to 10,000 rows.</p>
      <div class="report-cards">
        <form v-for="c in CARDS" :key="c.name" class="report-card" @submit.prevent="download(c)">
          <h3>{{ c.title }}</h3>
          <p>{{ c.text }}</p>
          <p v-if="c.range" class="range-label">{{ c.range }}: {{ range.from || 'the start' }} to {{ range.to || 'today' }}</p>
          <BaseButton type="submit" :disabled="busy === c.name" icon="download">{{ busy === c.name ? 'Building…' : 'Download CSV' }}<span class="sr-only"> for {{ c.title }}</span></BaseButton>
        </form>
      </div>
    </section>
  </template>
</template>

<style scoped>
.filter-label { font-weight: 700; margin: .5rem 0 0; }
.period-dates { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem .75rem; margin-bottom: .5rem; }
.period-dates input { width: auto; }
.rev-totals { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: 1rem; margin: 1rem 0; }
.rev-totals > div { display: grid; gap: .1rem; }
.rev-totals span { color: var(--muted); }
.big { font-family: var(--font-display, Georgia, serif); font-size: var(--text-headline); line-height: 1.2; }
.report-group { margin: 1.5rem 0; }
.report-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr)); gap: 1rem; }
.report-card { border: 1px solid var(--line); border-radius: var(--radius-card); padding: 1.25rem; display: flex; flex-direction: column; gap: .5rem; background: var(--white); }
.report-card h3 { margin: 0; }
.report-card p { margin: 0; flex: 1; }
.report-card .range-label { flex: none; font-size: var(--text-caption); color: var(--muted); }
</style>
