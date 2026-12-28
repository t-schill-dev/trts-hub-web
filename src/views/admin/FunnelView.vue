<script setup lang="ts">
import { PROBLEMS } from '../../copy/problems';
import PortalIcon from '../../components/PortalIcon.vue';
import BaseInput from '../../ui/BaseInput.vue';
import BaseButton from '../../ui/BaseButton.vue';
import ToggleButton from '../../ui/ToggleButton.vue';
import FilterBoxes from '../../components/FilterBoxes.vue';
import LivingFunnel from '../../components/LivingFunnel.vue';
import CountUp from '../../components/CountUp.vue';
import { useFormCheck } from '../../lib/formCheck';
// Funnel: how many contacts are in which stage, what each stage is worth, and where they came from.
// Everything on the page follows the year and month, the stage boxes and the picked source.
// A deal counts in the month it was created; counts are by current stage (docs/client-lifecycle.md).
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { CrmStage, FunnelRow, overdueItem, QuietLead, TrackedLink } from '../../contract';
import type { z } from 'zod';
import { CATEGORY_LABEL, ORIGIN_LABEL, STAGE_CATEGORY, STAGE_LABEL, type Category } from '../../lib/crm';
import { formatCalendarDate, formatDateTime, formatMoney } from '../../lib/format';
import { downloadReport, periodDates } from '../../lib/reportDownload';
import type { ReportName } from '../../contract';
import { site } from '../../config/site';
import SortTh from '../../components/SortTh.vue';
import { compareValues, useColumnSort } from '../../lib/useColumnSort';
import FilterMenu from '../../components/FilterMenu.vue';
import { useSession } from '../../stores/session';
import '../../preview/preview.css';

/** Validate on submit: buttons stay enabled and say what is missing. */
const check = useFormCheck();
const session = useSession();
type Funnel = Awaited<ReturnType<typeof adminApi.crmFunnel>>;
const data = ref<Funnel | null>(null);
const links = ref<TrackedLink[]>([]);
const linkSort = useColumnSort<'label' | 'visits' | 'last' | 'leads'>();
const sortedLinks = computed(() => {
  const k = linkSort.key.value;
  if (!k) return links.value;
  const val = (l: TrackedLink) => (k === 'label' ? l.label : k === 'visits' ? l.visits : k === 'last' ? (l.lastVisitAt ? Date.parse(l.lastVisitAt) : null) : l.leads);
  return links.value.map((l, i) => ({ l, i })).sort((a, b) => compareValues(val(a.l), val(b.l), linkSort.dir.value) || a.i - b.i).map((x) => x.l);
});
const quiet = ref<QuietLead[]>([]);
const late = ref<z.infer<typeof overdueItem>[]>([]);
const loading = ref(true);
const problem = ref('');
const busy = ref(false);
const label = ref('');
const copied = ref('');

// ---- filters. The year starts on the current year, the month on all months.
const thisYear = new Date().getFullYear();
const year = ref<number | null>(thisYear);
const month = ref<number | null>(null);
const hiddenStages = ref(new Set<string>());
const source = ref<string | null>(null);
const YEARS = [null, thisYear, thisYear - 1];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const yearItems = YEARS.map((y) => ({ key: y, label: y === null ? 'All years' : String(y) }));
const monthItems = [{ key: null as number | null, label: 'All months' }, ...MONTHS.map((m, i) => ({ key: i + 1 as number | null, label: m }))];
/** Colors by category: Lead sea, Opportunity blue, Client green, Later copper, Lost red (DESIGN.md tokens). */
const CAT_COLOR: Record<string, string> = { lead: '#85abab', opportunity: '#3d5a73', client: '#2f6b4f', later: '#a9773f', closed: '#9b3b32' };
const SOURCE_COLORS = ['#3d5a73', '#85abab', '#a9773f', '#2f6b4f', '#7a838c', '#8a5a28', '#9b3b32'];

async function load() {
  loading.value = !data.value;
  problem.value = '';
  try {
    const r = await adminApi.crmFunnel({ year: year.value, month: month.value });
    data.value = r;
    links.value = r.links;
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load the funnel. Please reload.';
  } finally {
    loading.value = false;
  }
}
onMounted(() => {
  void load();
  adminApi.crmQuietLeads().then((r) => { quiet.value = r; }).catch(() => { quiet.value = []; });
  adminApi.overdue().then((r) => { late.value = r.items; }).catch(() => { late.value = []; });
});
function pickYear(y: number | null) { year.value = y; source.value = null; void load(); }
function pickMonth(m: number | null) { month.value = m; source.value = null; void load(); }
function flip<T>(set: Set<T>, k: T): Set<T> {
  const n = new Set(set);
  if (n.has(k)) n.delete(k); else n.add(k);
  return n;
}
const stageShown = (s: string) => !hiddenStages.value.has(s);
/** Lost covers two stages, so one click on it hides or shows both. */
const GROUP: Record<string, string[]> = { lost: ['lost', 'rfp_expired'] };
function clickStage(s: string) {
  const all = GROUP[s] ?? [s];
  const on = stageShown(s);
  let next = hiddenStages.value;
  for (const st of all) next = on ? new Set(next).add(st) : (() => { const n = new Set(next); n.delete(st); return n; })();
  hiddenStages.value = next;
}

async function addLink() {
  if (!label.value.trim()) return;
  busy.value = true;
  problem.value = '';
  try {
    await adminApi.crmAddLink(label.value.trim());
    label.value = '';
    await load();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.weCouldNotSaveThat;
  } finally {
    busy.value = false;
  }
}

// ---- exports: the owner's CSV downloads for the pipeline side. Money reports live on the Reports page.
const exporting = ref('');
const exported = ref('');
const EXPORTS: { name: ReportName; title: string; follows: boolean }[] = [
  { name: 'pipeline', title: 'Open deals', follows: true },
  { name: 'source_performance', title: 'Source performance', follows: true },
  { name: 'contacts', title: 'Contacts', follows: false },
  { name: 'quiet_leads', title: 'Quiet leads', follows: false },
  { name: 'overdue_late', title: 'Overdue and late', follows: false },
];
async function exportCsv(x: (typeof EXPORTS)[number]) {
  exporting.value = x.name; exported.value = ''; problem.value = '';
  const res = await downloadReport(x.name, x.follows ? periodDates(year.value, month.value) : {});
  if (res.ok) exported.value = `${x.title} downloaded.`; else problem.value = res.message;
  exporting.value = '';
}

const urlFor = (l: TrackedLink) => `${site.websiteUrl}/?src=${encodeURIComponent(l.slug)}`;
async function copy(l: TrackedLink) {
  try {
    await navigator.clipboard.writeText(urlFor(l));
    copied.value = l.id;
  } catch {
    copied.value = '';
  }
}

// ---- numbers, all taken from the period's cells
const cells = computed(() => (data.value?.cells ?? []).filter((c) => stageShown(c.stage)));
const forSource = computed(() => cells.value.filter((c) => !source.value || c.source === source.value));
const sumBy = (rows: typeof cells.value, f: (c: (typeof cells.value)[number]) => number) => rows.reduce((n, c) => n + f(c), 0);
const total = computed(() => sumBy(forSource.value, (c) => c.count));
const stageN = (s: string) => sumBy((data.value?.cells ?? []).filter((c) => c.stage === s && (!source.value || c.source === source.value)), (c) => c.count);
const stageV = (s: string) => sumBy((data.value?.cells ?? []).filter((c) => c.stage === s && (!source.value || c.source === source.value)), (c) => c.value);
const FUNNEL_STAGES: CrmStage[] = ['to_contact', 'contacted', 'meeting_scheduled', 'in_conversation', 'proposal_sent', 'rfp_applied', 'won'];
const funnel = computed(() => {
  const rows = FUNNEL_STAGES.map((s) => ({ stage: s, name: STAGE_LABEL[s], category: STAGE_CATEGORY[s], n: stageN(s), value: stageV(s), on: stageShown(s) }))
    .filter((r) => r.stage !== 'rfp_applied' || r.n > 0 || !r.on);
  return rows.map((r) => ({ ...r, categoryLabel: CATEGORY_LABEL[r.category], color: CAT_COLOR[r.category] ?? '#85abab' }));
});
// Later and Lost sit under the funnel as flat bars in the same list, in their own colours, so one click hides or shows any stage.
const funnelRows = computed(() => [
  ...funnel.value,
  ...side.value.map((x) => ({ stage: x.stages[0]!, stages: x.stages, name: x.name, categoryLabel: x.hint, category: x.key, n: x.n, value: x.value, on: x.on, color: CAT_COLOR[x.key] ?? '#85abab', flat: true })),
]);
const side = computed(() => [
  { key: 'later' as Category, stages: ['nurture'], name: 'Later (Nurture)', n: stageN('nurture'), value: stageV('nurture'), hint: 'Waiting for a later follow-up', on: stageShown('nurture') },
  { key: 'closed' as Category, stages: ['lost', 'rfp_expired'], name: 'Lost', n: stageN('lost') + stageN('rfp_expired'), value: stageV('lost') + stageV('rfp_expired'), hint: 'not won', on: stageShown('lost') },
]);
const won = computed(() => sumBy(forSource.value.filter((c) => c.stage === 'won'), (c) => c.count));
const openValue = computed(() => sumBy(forSource.value.filter((c) => c.stage === 'in_conversation' || c.stage === 'proposal_sent' || c.stage === 'rfp_applied'), (c) => c.value));
const wonValue = computed(() => sumBy(forSource.value.filter((c) => c.stage === 'won'), (c) => c.value));
/** Won as a share of every contact in the period. Nothing to show until there is a contact. */
const conversion = computed(() => (total.value ? `${Math.round((won.value / total.value) * 100)}%` : ''));

// donut: sources, following the period and the stage boxes (not the picked source, so you can switch)
const sources = computed(() => {
  const by = new Map<string, number>();
  for (const c of cells.value) by.set(c.source, (by.get(c.source) ?? 0) + c.count);
  const all = sumBy(cells.value, (c) => c.count);
  return [...by.entries()].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, n], i) => ({ name, n, share: all ? n / all : 0, color: name === NO_SOURCE ? '#b4bdbf' : SOURCE_COLORS[i % SOURCE_COLORS.length]! }));
});
const R = 80, r = 48, C = 100;
const pt = (rad: number, a: number) => `${(C + rad * Math.cos(a)).toFixed(2)} ${(C + rad * Math.sin(a)).toFixed(2)}`;
const slices = computed(() => {
  let a = -Math.PI / 2;
  return sources.value.map((s) => {
    const b = a + s.share * 2 * Math.PI;
    const d = s.share >= 0.999
      ? `M${C} ${C - R}A${R} ${R} 0 1 1 ${C - 0.01} ${C - R}L${C - 0.01} ${C - r}A${r} ${r} 0 1 0 ${C} ${C - r}Z`
      : `M${pt(R, a)}A${R} ${R} 0 ${s.share > 0.5 ? 1 : 0} 1 ${pt(R, b)}L${pt(r, b)}A${r} ${r} 0 ${s.share > 0.5 ? 1 : 0} 0 ${pt(r, a)}Z`;
    a = b;
    return { ...s, d };
  });
});
const pickSource = (name: string) => { source.value = source.value === name ? null : name; };

// ---- links to the Contacts page with the same filters preselected (it reads them from the address)
const ALL_STAGES = ['to_contact', 'contacted', 'meeting_scheduled', 'no_show', 'in_conversation', 'proposal_sent', 'rfp_applied', 'won', 'nurture', 'lost', 'rfp_expired'];
const NO_SOURCE = 'No source';
function contactsLink(opts: { source?: string | null; stages?: string[] } = {}) {
  const query: Record<string, string> = { from: 'funnel' };
  const src = opts.source === undefined ? source.value : opts.source;
  if (src) query.source = src === NO_SOURCE ? '__none__' : src;
  const stages = opts.stages ?? ALL_STAGES.filter((st) => stageShown(st));
  if (stages.length && stages.length < ALL_STAGES.length) query.stage = stages.join(',');
  if (year.value) query.year = String(year.value);
  if (month.value) query.month = String(month.value);
  return { name: 'organizations', query };
}

const origins = computed(() => (['inbound', 'outbound', 'unknown'] as const).map((o) => ({ origin: o, n: sumBy(forSource.value.filter((c) => c.origin === o), (c) => c.count) })).filter((o) => o.n > 0));
const trend = computed(() => {
  const rows = (data.value?.monthly ?? []).filter((m) => stageShown(m.stage) && (!source.value || m.source === source.value));
  const n = MONTHS.map((_, i) => sumBy(rows.filter((m) => m.month === i + 1) as never[], (m: { count: number }) => m.count));
  const max = Math.max(1, ...n);
  return n.map((c, i) => ({ name: MONTHS[i]!, n: c, h: Math.max(2, Math.round((c / max) * 100)), picked: month.value === i + 1 }));
});
const trendYear = computed(() => year.value ?? thisYear);
const rate = (r: FunnelRow) => (r.total ? `${Math.round((r.client / r.total) * 100)}%` : 'None yet');
void rate;
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Funnel</h1>
      <p class="lead-line">How many contacts are in which stage, what each stage is worth, and where they came from. A contact counts in the month it was created.</p>
    </div>
  </div>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  <p v-if="loading" role="status">Loading the funnel…</p>

  <template v-else-if="data">
    <FilterMenu :active="(year !== thisYear ? 1 : 0) + (month !== null ? 1 : 0)">
      <div class="fm-group"><span id="f-year" class="fm-label">Year</span>
        <FilterBoxes label="Year" :items="yearItems" :selected="(k) => year === k" @pick="pickYear" /></div>
      <div class="fm-group"><span id="f-month" class="fm-label">Month</span>
        <FilterBoxes label="Month" :items="monthItems" :selected="(k) => month === k" @pick="pickMonth" /></div>
      <template #actions>
        <router-link class="button-link secondary" :to="contactsLink()">See {{ total }} {{ total === 1 ? 'contact' : 'contacts' }}</router-link>
      </template>
    </FilterMenu>
    <p v-if="source" class="hint">Showing only <strong>{{ source }}</strong>. <BaseButton type="button" variant="secondary" @click="source = null">Show all sources</BaseButton></p>

    <p class="hint open-contacts">The “See {{ total }} {{ total === 1 ? 'contact' : 'contacts' }}” button opens Contacts with this year, month, stages and source already picked. You can change them there.</p>

    <div class="funnel-tiles">
      <div class="card"><strong class="big"><CountUp :value="total" /></strong><span>{{ total === 1 ? 'contact' : 'contacts' }}</span></div>
      <div class="card"><strong class="big">{{ formatMoney(openValue) }}</strong><span>open in Qualified and Proposal</span></div>
      <div class="card"><strong class="big"><CountUp :value="won" /><small v-if="conversion" class="rate">{{ conversion }}</small></strong><span>became clients{{ conversion ? ' (conversion rate)' : '' }}</span></div>
      <div class="card"><strong class="big">{{ formatMoney(wonValue) }}</strong><span>deal and project value (Won)</span></div>
    </div>

    <div class="funnel-grid">
      <section class="card" aria-labelledby="fh">
        <h2 id="fh">Pipeline funnel</h2>
        <p class="hint">Contacts per stage, with the proposal value in each. Click any stage to hide or show it; everything on the page follows.</p>
        <p v-if="!total && !data.cells.length" class="note">No deals in this period. Pick another month or year.</p>
        <LivingFunnel v-else :rows="funnelRows" @pick="clickStage">
          <template #link="{ row }">
            <router-link class="row-link" :to="contactsLink({ stages: row.stages ?? [row.stage] })"><PortalIcon name="external" /><span class="sr-only">Open contacts in {{ row.name }}</span></router-link>
          </template>
        </LivingFunnel>
        <details class="numbers-fold">
          <summary>Show the numbers as a table</summary>
          <div class="table-wrap">
            <table class="scroll-table">
              <caption class="sr-only">Contacts and proposal value by stage</caption>
              <thead><tr><th>Stage</th><th>Contacts</th><th>Proposal value</th></tr></thead>
              <tbody>
                <tr v-for="s in funnel" :key="s.stage"><td>{{ s.name }}</td><td>{{ s.n }}</td><td>{{ s.value ? formatMoney(s.value) : 'None' }}</td></tr>
                <tr v-for="x in side" :key="x.name"><td>{{ x.name }}</td><td>{{ x.n }}</td><td>{{ x.value ? formatMoney(x.value) : 'None' }}</td></tr>
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section class="card" aria-labelledby="dh">
        <h2 id="dh">By source</h2>
        <p class="hint">Click a slice or a name to look at one source only. “No source” are contacts added without a source; open them from the Contacts link and set one.</p>
        <p v-if="!sources.length" class="note">No contacts for this period and these stages.</p>
        <div v-else class="donut-wrap">
          <svg viewBox="0 0 200 200" role="img" :aria-label="`Contacts by source: ${sources.map((s) => `${s.name} ${s.n}`).join(', ')}`">
            <path v-for="s in slices" :key="s.name" :d="s.d" :fill="s.color" stroke="#fff" stroke-width="2" class="slice" :class="{ off: source && source !== s.name }" @click="pickSource(s.name)" />
            <text x="100" y="98" text-anchor="middle" class="donut-n">{{ source ? sources.find((s) => s.name === source)?.n ?? 0 : sumBy(cells, (c) => c.count) }}</text>
            <text x="100" y="116" text-anchor="middle" class="donut-s">contacts</text>
          </svg>
          <ul class="legend">
            <li v-for="s in sources" :key="s.name" class="legend-line">
              <ToggleButton class="source-row" :aria-pressed="source === s.name" @click="pickSource(s.name)">
                <span class="swatch" :style="{ background: s.color }" aria-hidden="true" /><span>{{ s.name }}</span><span>{{ s.n }} · {{ Math.round(s.share * 100) }}%</span>
              </ToggleButton>
              <router-link class="row-link" :to="contactsLink({ source: s.name })"><PortalIcon name="external" /><span class="sr-only">Open contacts from {{ s.name }}</span></router-link>
            </li>
          </ul>
        </div>
      </section>
    </div>

    <section class="card" aria-labelledby="ioh">
      <h2 id="ioh">Inbound and outbound</h2>
      <p class="hint">Who reached out first. Website messages and Cal.com bookings are inbound; for a lead you add by hand, you pick it.</p>
      <div v-if="origins.length" class="io-bar" aria-hidden="true">
        <span v-for="o in origins" :key="o.origin" :style="{ width: `${(o.n / total) * 100}%`, background: o.origin === 'inbound' ? '#3d5a73' : o.origin === 'outbound' ? '#a9773f' : '#7a838c' }" />
      </div>
      <p><span v-for="o in origins" :key="o.origin" class="io-item">{{ ORIGIN_LABEL[o.origin] }}: <strong>{{ o.n }}</strong></span><span v-if="!origins.length">Nothing to show for this period.</span></p>
    </section>

    <section class="card" aria-labelledby="trh">
      <h2 id="trh">New contacts by month, {{ trendYear }}</h2>
      <p class="hint">Follows the stage boxes and the picked source. The picked month is dark.</p>
      <ol class="trend">
        <li v-for="m in trend" :key="m.name" :class="{ picked: m.picked }">
          <span class="trend-bar" :style="{ height: `${m.h}%` }" /><span class="trend-name">{{ m.name }}<span class="sr-only">: {{ m.n }}</span></span>
        </li>
      </ol>
    </section>

    <div class="funnel-grid even">
      <section class="card" aria-labelledby="qh">
        <h2 id="qh">Quiet leads</h2>
        <p class="hint">Open leads with nothing happening for 21 days or more.</p>
        <p v-if="!quiet.length" class="note">No quiet leads. Everyone has been in touch recently.</p>
        <ul v-else class="row-list">
          <li v-for="q in quiet" :key="q.dealId">
            <span class="row-main">
              <router-link class="row-title" :to="{ name: 'organization', params: { id: q.organizationId } }"><strong>{{ q.organizationName }}</strong></router-link>
              <span class="row-sub">{{ STAGE_LABEL[q.stage] }}{{ q.contactName ? ` · ${q.contactName}` : '' }}</span>
            </span>
            <span class="row-end"><span class="tag tag-waiting">{{ q.daysQuiet }} days quiet</span></span>
          </li>
        </ul>
      </section>
      <section class="card" aria-labelledby="oh">
        <h2 id="oh">Overdue and late</h2>
        <p class="hint">Client steps and actions 3 or more business days late. They have had their one reminder.</p>
        <p v-if="!late.length" class="note">Nothing is late.</p>
        <ul v-else class="row-list">
          <li v-for="o in late" :key="o.kind + o.targetId">
            <span class="row-main">
              <router-link class="row-title" :to="{ name: 'organization-project', params: { id: o.organizationId } }"><strong>{{ o.title }}</strong></router-link>
              <span class="row-sub">{{ o.organizationName }} · due {{ formatCalendarDate(o.dueOn) }}</span>
            </span>
            <span class="row-end"><span class="tag tag-overdue">{{ o.businessDaysOverdue }} business days late</span></span>
          </li>
        </ul>
      </section>
    </div>

    <section v-if="session.isOwner" class="card wide-card" aria-labelledby="exh">
      <h2 id="exh">Export from the funnel</h2>
      <p class="hint">CSV files for Excel, Numbers and Google Sheets. Open deals and Source performance follow the year and month picked above. Money reports, such as revenue by month and invoices, are on the Reports page.</p>
      <p v-if="exported" class="ok" role="status">{{ exported }}</p>
      <div class="export-row">
        <BaseButton v-for="x in EXPORTS" :key="x.name" type="button" variant="secondary" icon="download" :disabled="exporting === x.name" @click="exportCsv(x)">{{ exporting === x.name ? 'Building…' : x.title }}<span class="sr-only"> as CSV</span></BaseButton>
      </div>
    </section>

    <div class="today-grid">
      <section class="panel" aria-labelledby="tl">
        <h2 id="tl">Tracked links for social posts</h2>
        <p v-if="!links.length" class="note">No tracked links yet.{{ session.isOwner ? ' Name one below, then paste its link into your post.' : '' }}</p>
        <div v-else class="data-wrap">
          <table class="data-table">
            <thead>
              <tr><SortTh label="Link" :sorted="linkSort.ariaSort('label')" @sort="linkSort.click('label')" /><SortTh class="num" label="Visits" :sorted="linkSort.ariaSort('visits')" @sort="linkSort.click('visits', 'desc')" /><SortTh label="Last visit" :sorted="linkSort.ariaSort('last')" @sort="linkSort.click('last', 'desc')" /><SortTh class="num" label="Leads" :sorted="linkSort.ariaSort('leads')" @sort="linkSort.click('leads', 'desc')" /><th scope="col" class="shrink"><span class="sr-only">Copy</span></th></tr>
            </thead>
            <tbody>
              <tr v-for="l in sortedLinks" :key="l.id">
                <th scope="row"><strong>{{ l.label }}</strong> <code class="cell-sub">{{ urlFor(l) }}</code></th>
                <td class="num">{{ l.visits }}</td>
                <td>{{ l.lastVisitAt ? formatDateTime(l.lastVisitAt) : 'None yet' }}</td>
                <td class="num">{{ l.leads }}</td>
                <td class="shrink"><BaseButton type="button" variant="secondary" @click="copy(l)" icon="link">{{ copied === l.id ? 'Copied' : 'Copy link' }}<span class="sr-only"> for {{ l.label }}</span></BaseButton></td>
              </tr>
            </tbody>
          </table>
        </div>
        <form v-if="session.isOwner" @submit.prevent="check.need('link', !!label.trim(), 'Name the link first.', 'link-label') && addLink()">
          <label for="link-label">Name this link (for example LinkedIn post: accessibility)</label>
          <BaseInput id="link-label" v-model="label" maxlength="60" />
          <BaseButton type="submit" variant="secondary" :disabled="busy" icon="link" title="Create a tracked link, so visits from a campaign are counted">New link</BaseButton>
          <p v-if="check.missingFor('link')" class="problem" role="alert">{{ check.missingFor('link') }}</p>
        </form>
        <p class="hint">
          Visits are counted when the website reports the link's name; until it does, the count stays at 0.
          A Cal.com booking that came through a link is labeled with the link's name. For a lead you add by hand,
          type the link's name as the source and it is counted here.
        </p>
      </section>

    </div>
  </template>
</template>

<style scoped>
.filter-label { font-weight: 700; margin: .5rem 0 0; }
.funnel-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: .75rem; margin: 1rem 0; }
.funnel-tiles .card { margin: 0; display: grid; gap: .1rem; }
.big { font-family: var(--font-display, Georgia, serif); font-size: var(--text-headline); line-height: 1.2; }
.funnel-tiles span { color: var(--muted); }
.rate { margin-left: .6rem; font-family: var(--font-body); font-size: var(--text-subtitle); font-weight: 700; color: var(--muted); }
.funnel-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 1rem; }
@media (max-width: 859px) { .funnel-grid { grid-template-columns: 1fr; } }
.open-contacts { display: flex; flex-wrap: wrap; align-items: center; gap: .75rem; margin: .25rem 0 0; }
.open-contacts .button-link { margin: 0; }
.legend-line { display: grid; grid-template-columns: 1fr auto; gap: .25rem; align-items: center; }
.row-link { min-height: 44px; display: inline-flex; align-items: center; justify-content: center; width: 44px; padding: 0; color: var(--navy); text-decoration: none; background: var(--white); border: 1px solid var(--pebble); border-radius: var(--radius-button); }
.row-link:hover { background: var(--sea-soft); border-color: var(--navy); }
.source-row:focus-visible, .slice:focus-visible { outline: 3px solid var(--navy); outline-offset: 2px; }
.source-row:focus-visible, .slice:focus-visible { outline: 3px solid var(--navy); outline-offset: 2px; }
.donut-wrap { display: grid; justify-items: center; gap: 1rem; }
.donut-wrap svg { max-width: 260px; width: 100%; }
.slice { cursor: pointer; transition: opacity .2s; }
.slice.off { opacity: .25; }
.donut-n { font-size: 26px; font-weight: 700; fill: var(--navy); }
.donut-s { font-size: var(--text-micro); fill: var(--muted); }
.legend { list-style: none; margin: 0; padding: 0; width: 100%; display: grid; gap: .25rem; }
.source-row { display: grid; grid-template-columns: 1rem 1fr auto; gap: .6rem; align-items: center; width: 100%; min-height: 44px; margin: 0; padding: .25rem .5rem; background: none; border: 1px solid transparent; border-radius: var(--radius-input); color: inherit; font: inherit; text-align: left; cursor: pointer; }
.source-row:hover { background: var(--sea-soft); }
.source-row[aria-pressed='true'] { border-color: var(--navy); background: var(--sea-soft); font-weight: 700; }
.swatch { width: 1rem; height: 1rem; border-radius: var(--radius-input); display: inline-block; }
.io-bar { display: flex; height: 22px; border-radius: var(--radius-input); overflow: hidden; margin: .25rem 0 .75rem; }
.io-item { margin-right: 1.5rem; }
.trend { list-style: none; margin: 0 0 1.6rem; padding: 0; display: flex; align-items: flex-end; gap: 6px; height: 110px; }
.trend li { flex: 1; height: 100%; display: flex; align-items: flex-end; position: relative; }
.trend-bar { display: block; width: 100%; background: var(--sea); border-radius: var(--radius-input) var(--radius-input) 0 0; }
.trend li.picked .trend-bar { background: var(--navy); }
.trend-name { position: absolute; bottom: -1.5rem; left: 50%; transform: translateX(-50%); font-size: var(--text-micro); color: var(--muted); }
.funnel-grid.even { grid-template-columns: 1fr 1fr; margin: 1rem 0; }
@media (max-width: 859px) { .funnel-grid.even { grid-template-columns: 1fr; } }
.export-row { display: flex; flex-wrap: wrap; gap: .5rem; }
.numbers-fold { margin-top: 1rem; }
/* The disclosure sits inside its card and looks like the button it is, never a card of its own. */
.numbers-fold summary { cursor: pointer; font-weight: 700; min-height: 44px; display: inline-flex; align-items: center; padding: 0 1rem; background: var(--sand-bg); border: 1px solid var(--sand-edge); border-radius: var(--radius-button); }
.numbers-fold summary:hover { background: var(--sand-hover); }
.numbers-fold[open] summary { margin-bottom: .75rem; }
@media (prefers-reduced-motion: reduce) { .slice { transition: none; } }
</style>
