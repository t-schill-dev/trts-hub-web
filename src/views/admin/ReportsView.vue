<script setup lang="ts">
import BaseInput from '../../ui/BaseInput.vue';
import BaseButton from '../../ui/BaseButton.vue';
import { reactive, ref } from 'vue';
import { explain } from '../../lib/adminApi';
import { REPORT_NAMES, type ReportName } from '../../contract';
import { useSession } from '../../stores/session';
import '../../preview/preview.css';

const session = useSession();

type Card = { name: ReportName; title: string; text: string; range?: string; days?: boolean };
const GROUPS: { heading: string; cards: Card[] }[] = [
  {
    heading: 'Your lists',
    cards: [
      { name: 'clients', title: 'Clients', text: 'One row per client: phase, who has the ball, open and overdue steps, people, last sign-in.' },
      { name: 'pipeline', title: 'Pipeline', text: 'One row per open deal: stage, days in stage, value, next step, follow-up, source, tags.', range: 'Created between' },
      { name: 'closed_deals', title: 'Closed deals', text: 'Won and lost deals with value, closed date, lost reason and days to close.', range: 'Closed between' },
      { name: 'projects', title: 'Projects', text: 'One row per project: steps, deliverables in review, requirements, change requests, invoices outstanding.', range: 'Started between' },
      { name: 'invoices', title: 'Invoices', text: 'One row per invoice with amount, status, dates and days past the follow-up date.', range: 'Sent between' },
      { name: 'contacts', title: 'Contacts', text: 'One row per person with organization, category, stage, source, tags and the do not contact flag.' },
    ],
  },
  {
    heading: 'More views',
    cards: [
      { name: 'revenue_by_month', title: 'Revenue by month', text: 'New, won and lost deals and their value, month by month. Good for your accountant.', range: 'Months between' },
      { name: 'source_performance', title: 'Source performance', text: 'For each source: leads, deals, how far they got, and how many were won.', range: 'Deals created between' },
      { name: 'quiet_leads', title: 'Quiet leads', text: 'Open leads with nothing happening for a number of days.', days: true },
      { name: 'overdue_late', title: 'Overdue and late', text: 'Steps and invoices past their date, and who they are waiting on.' },
    ],
  },
];

const form = reactive<Record<string, { from: string; to: string; days: number }>>({});
for (const n of REPORT_NAMES) form[n] = { from: '', to: '', days: 21 };
const busy = ref('');
const done = ref('');
const problem = ref('');

async function download(card: Card) {
  busy.value = card.name; done.value = ''; problem.value = '';
  const f = form[card.name]!;
  const qs = new URLSearchParams();
  if (card.range && f.from) qs.set('from', f.from);
  if (card.range && f.to) qs.set('to', f.to);
  if (card.days) qs.set('days', String(f.days));
  try {
    const res = await fetch(`/api/admin/reports/${card.name}.csv${qs.size ? `?${qs}` : ''}`, { credentials: 'same-origin' });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string; field?: string };
      problem.value = data.error === 'too_many_rows'
        ? 'That report has more than 10,000 rows. Choose a shorter date range and try again.'
        : data.error === 'invalid_input' ? 'Check the dates: the first date must not be after the last.' : explain(data.error ?? 'unknown_error', data.field);
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (res.headers.get('Content-Disposition') ?? '').match(/filename="([^"]+)"/)?.[1] ?? `${card.name}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    done.value = `${card.title} downloaded.`;
  } catch {
    problem.value = 'We could not build that report. Please try again.';
  } finally {
    busy.value = '';
  }
}
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Reports</h1>
      <p class="lead-line">Download your data as a CSV file that opens in Excel, Numbers and Google Sheets. Each file is built when you ask and is not kept on the server.</p>
    </div>
  </div>
  <p v-if="!session.isOwner" class="note">Only the owner can download reports.</p>
  <template v-else>
    <p class="hint">Private notes are never included. Each download is written to the activity log. Do not use these lists for sales email without checking the do not contact column. A report can hold up to 10,000 rows. Dates are US Eastern time.</p>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-if="done" class="ok" role="status">{{ done }}</p>
    <section v-for="g in GROUPS" :key="g.heading" class="report-group">
      <h2>{{ g.heading }}</h2>
      <div class="report-cards">
        <form v-for="c in g.cards" :key="c.name" class="report-card" @submit.prevent="download(c)">
          <h3>{{ c.title }}</h3>
          <p>{{ c.text }}</p>
          <div v-if="c.range" class="report-range">
            <span class="range-label">{{ c.range }} (optional)</span>
            <label :for="`rf-${c.name}`" class="sr-only">{{ c.title }}: first date</label>
            <BaseInput :id="`rf-${c.name}`" v-model="form[c.name]!.from" type="date" />
            <label :for="`rt-${c.name}`" class="sr-only">{{ c.title }}: last date</label>
            <BaseInput :id="`rt-${c.name}`" v-model="form[c.name]!.to" type="date" />
          </div>
          <div v-if="c.days" class="report-range">
            <label :for="`rd-${c.name}`">Quiet for at least (days)</label>
            <BaseInput :id="`rd-${c.name}`" v-model.number="form[c.name]!.days" type="number" min="1" max="3650" />
          </div>
          <BaseButton type="submit" :disabled="busy === c.name" icon="download">{{ busy === c.name ? 'Building…' : 'Download CSV' }}<span class="sr-only"> for {{ c.title }}</span></BaseButton>
        </form>
      </div>
    </section>
  </template>
</template>

<style scoped>
.report-group { margin: 1.5rem 0; }
.report-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr)); gap: 1rem; }
.report-card { border: 1px solid var(--sand-edge); border-radius: 8px; padding: 1rem; display: flex; flex-direction: column; gap: 0.5rem; background: #fff; }
.report-card h3 { margin: 0; }
.report-card p { margin: 0; flex: 1; }
.report-range { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.range-label { flex-basis: 100%; font-size: 0.875rem; }
.report-range input { width: auto; flex: 1 1 8rem; }
</style>
