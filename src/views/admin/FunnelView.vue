<script setup lang="ts">
import BaseInput from '../../ui/BaseInput.vue';
import BaseButton from '../../ui/BaseButton.vue';
import { useFormCheck } from '../../lib/formCheck';
// Funnel: where contacts come from and how far each source gets, plus tracked
// links for social posts. Counts are real deals by their current stage, grouped
// as Lead, Opportunity, Client and Closed (docs/client-lifecycle.md), by source
// and by who reached out first (inbound or outbound).
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { FunnelOriginRow, FunnelRow, TrackedLink } from '../../contract';
import { ORIGIN_LABEL } from '../../lib/crm';
import { formatMoney } from '../../lib/format';
import { site } from '../../config/site';
import { useSession } from '../../stores/session';
import '../../preview/preview.css';

/** Validate on submit: buttons stay enabled and say what is missing. */
const check = useFormCheck();
const session = useSession();
const rows = ref<FunnelRow[]>([]);
const origins = ref<FunnelOriginRow[]>([]);
const links = ref<TrackedLink[]>([]);
const revenue = ref<Awaited<ReturnType<typeof adminApi.crmRevenue>> | null>(null);
const monthName = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const loading = ref(true);
const problem = ref('');
const busy = ref(false);
const label = ref('');
const copied = ref('');

async function load() {
  try {
    const r = await adminApi.crmFunnel();
    rows.value = r.sources;
    origins.value = r.origins;
    links.value = r.links;
    revenue.value = await adminApi.crmRevenue().catch(() => null);
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load the funnel. Please reload.';
  } finally {
    loading.value = false;
  }
}
onMounted(load);

async function addLink() {
  if (!label.value.trim()) return;
  busy.value = true;
  problem.value = '';
  try {
    await adminApi.crmAddLink(label.value.trim());
    label.value = '';
    await load();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not save that. Please try again.';
  } finally {
    busy.value = false;
  }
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

const sum = (k: 'lead' | 'opportunity' | 'client' | 'later' | 'closed' | 'total') => rows.value.reduce((n, r) => n + r[k], 0);
const rate = (r: { client: number; total: number }) => (r.total ? `${Math.round((r.client / r.total) * 100)}%` : 'None yet');
const steps = computed(() => [
  { name: 'Lead', n: sum('lead') },
  { name: 'Opportunity', n: sum('opportunity') },
  { name: 'Client', n: sum('client') },
  { name: 'Later', n: sum('later') },
  { name: 'Lost', n: sum('closed') },
]);
const widest = computed(() => Math.max(1, ...steps.value.map((s) => s.n)));
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Funnel</h1>
      <p class="lead-line">Where your contacts come from and how far each source gets. Counts are deals by their current stage.</p>
    </div>
  </div>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  <p v-if="loading" role="status">Loading the funnel…</p>

  <template v-else>
    <section class="panel" aria-labelledby="all">
      <h2 id="all">All sources together</h2>
      <p v-if="!rows.length" class="note">No deals yet. Add a lead on the Pipeline page and it shows here.</p>
      <ul v-else class="funnel-steps">
        <li v-for="s in steps" :key="s.name">
          <strong>{{ s.name }}</strong>
          <span class="funnel-bar" :style="{ width: `${Math.round((s.n / widest) * 100)}%`, minWidth: '3rem', background: 'var(--sea)', color: 'var(--navy)' }">{{ s.n }}</span>
        </li>
      </ul>
    </section>

    <section v-if="revenue" class="card wide-card" aria-labelledby="rev">
      <h2 id="rev">Revenue from proposals</h2>
      <p class="hint">Won deals count on the day they were won; Lost deals show what was not won. Open is what is still in Qualified or Proposal.</p>
      <p><strong>Open in the pipeline: {{ formatMoney(revenue.openValue) }}</strong>
        <template v-if="revenue.openWithoutValue"> · {{ revenue.openWithoutValue }} without a value yet</template></p>
      <p v-if="!revenue.months.length" class="note">No Won or Lost deals yet.</p>
      <div v-else class="table-wrap">
        <table class="scroll-table">
          <caption class="sr-only">Revenue by month</caption>
          <thead><tr><th>Month</th><th>Won</th><th>Won value</th><th>Lost</th><th>Lost value</th></tr></thead>
          <tbody>
            <tr v-for="m in revenue.months" :key="m.month">
              <td data-label="Month"><strong>{{ monthName(m.month) }}</strong></td>
              <td data-label="Won">{{ m.wonCount }}</td><td data-label="Won value">{{ formatMoney(m.wonValue) }}</td>
              <td data-label="Lost">{{ m.lostCount }}</td><td data-label="Lost value">{{ formatMoney(m.lostValue) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="revenue.wonWithoutValue" class="hint">{{ revenue.wonWithoutValue }} Won {{ revenue.wonWithoutValue === 1 ? 'deal has' : 'deals have' }} no value, so they count as $0. Add the value on the contact record.</p>
    </section>

    <section v-if="rows.length" class="card wide-card">
      <h2>By source</h2>
      <p class="hint">Source is where the contact first came from, such as a tracked link, Cal.com or a referral.</p>
      <div class="table-wrap">
        <table class="scroll-table">
          <caption class="sr-only">Contacts by source, where they first came from</caption>
          <thead><tr><th>Source</th><th>Lead</th><th>Opportunity</th><th>Client</th><th>Later</th><th>Lost</th><th>Share who became clients</th><th>Client value</th></tr></thead>
          <tbody>
            <tr v-for="r in rows" :key="r.source">
              <td data-label="Source"><strong>{{ r.source }}</strong></td>
              <td data-label="Lead">{{ r.lead }}</td><td data-label="Opportunity">{{ r.opportunity }}</td>
              <td data-label="Client">{{ r.client }}</td><td data-label="Later">{{ r.later }}</td><td data-label="Lost">{{ r.closed }}</td>
              <td data-label="Share who became clients">{{ rate(r) }}</td>
              <td data-label="Client value">{{ formatMoney(r.clientValue) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="hint">Lead is New, Contacted and Get to know call. Opportunity is Qualified and Proposal. Client is Won. Later is Nurture. Client value adds up the proposal values of the Won deals.</p>
    </section>

    <section v-if="origins.length" class="card wide-card">
      <h2>Inbound and outbound</h2>
      <div class="table-wrap">
        <table class="scroll-table">
          <caption class="sr-only">Contacts by who reached out first, inbound or outbound</caption>
          <thead><tr><th>Who reached out first</th><th>Lead</th><th>Opportunity</th><th>Client</th><th>Later</th><th>Lost</th><th>Share who became clients</th><th>Client value</th></tr></thead>
          <tbody>
            <tr v-for="r in origins" :key="r.origin">
              <td data-label="Who reached out first"><strong>{{ ORIGIN_LABEL[r.origin] }}</strong></td>
              <td data-label="Lead">{{ r.lead }}</td><td data-label="Opportunity">{{ r.opportunity }}</td>
              <td data-label="Client">{{ r.client }}</td><td data-label="Later">{{ r.later }}</td><td data-label="Lost">{{ r.closed }}</td>
              <td data-label="Share who became clients">{{ rate(r) }}</td>
              <td data-label="Client value">{{ formatMoney(r.clientValue) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="hint">Website messages and Cal.com bookings are inbound. For a lead you add by hand, you pick it.</p>
    </section>

    <div class="today-grid">
      <section class="panel" aria-labelledby="tl">
        <h2 id="tl">Tracked links for social posts</h2>
        <p v-if="!links.length" class="note">No tracked links yet.{{ session.isOwner ? ' Name one below, then paste its link into your post.' : '' }}</p>
        <ul v-else class="row-list">
          <li v-for="l in links" :key="l.id">
            <span class="row-main">
              <strong>{{ l.label }}</strong>
              <code class="row-sub">{{ urlFor(l) }}</code>
            </span>
            <span class="row-actions">
              <span>{{ l.leads }} {{ l.leads === 1 ? 'lead' : 'leads' }}</span>
              <BaseButton type="button" variant="secondary" @click="copy(l)" icon="link">{{ copied === l.id ? 'Copied' : 'Copy link' }}<span class="sr-only"> for {{ l.label }}</span></BaseButton>
            </span>
          </li>
        </ul>
        <form v-if="session.isOwner" @submit.prevent="check.need('link', !!label.trim(), 'Name the link first.', 'link-label') && addLink()">
          <label for="link-label">Name this link (for example LinkedIn post: accessibility)</label>
          <BaseInput id="link-label" v-model="label" maxlength="60" />
          <BaseButton type="submit" variant="secondary" :disabled="busy" icon="link" title="Create a tracked link, so visits from a campaign are counted">New link</BaseButton>
          <p v-if="check.missingFor('link')" class="problem" role="alert">{{ check.missingFor('link') }}</p>
        </form>
        <p class="hint">
          A Cal.com booking that came through a link is labeled with the link's name. For a lead you add by hand,
          type the link's name as the source and it is counted here.
        </p>
      </section>

      <section class="panel" aria-labelledby="nl">
        <h2 id="nl">Newsletter</h2>
        <p><strong>Not built yet.</strong> Opt-in sign-up on your website, a consent record, and sending through Resend with one-click unsubscribe.</p>
      </section>
    </div>
  </template>
</template>
