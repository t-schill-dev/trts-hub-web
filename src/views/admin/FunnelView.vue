<script setup lang="ts">
// Funnel: where contacts come from and how far each source gets, plus tracked
// links for social posts. Counts are real deals by their current stage. Leads
// from the website form and Cal.com are labeled by those steps once they are built;
// until then a source is whatever was typed when the lead was added.
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { FunnelRow, TrackedLink } from '../../contract';
import { site } from '../../config/site';
import { useSession } from '../../stores/session';
import '../../preview/preview.css';

const session = useSession();
const rows = ref<FunnelRow[]>([]);
const links = ref<TrackedLink[]>([]);
const loading = ref(true);
const problem = ref('');
const busy = ref(false);
const label = ref('');
const copied = ref('');

async function load() {
  try {
    const r = await adminApi.crmFunnel();
    rows.value = r.sources;
    links.value = r.links;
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

const sum = (k: 'lead' | 'meeting' | 'proposal' | 'won' | 'total') => rows.value.reduce((n, r) => n + r[k], 0);
const rate = (r: { won: number; total: number }) => (r.total ? `${Math.round((r.won / r.total) * 100)}%` : 'None yet');
const steps = computed(() => [
  { name: 'Lead', n: sum('lead') },
  { name: 'Meeting', n: sum('meeting') },
  { name: 'Proposal', n: sum('proposal') },
  { name: 'Won', n: sum('won') },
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
          <span class="funnel-bar" :style="{ width: `${Math.round((s.n / widest) * 100)}%`, minWidth: '3rem', background: 'var(--navy)', color: 'var(--white)' }">{{ s.n }}</span>
        </li>
      </ul>
    </section>

    <section v-if="rows.length" class="card wide-card">
      <h2>By source</h2>
      <div class="table-wrap">
        <table class="stack-table">
          <thead><tr><th>Source</th><th>Lead</th><th>Meeting</th><th>Proposal</th><th>Won</th><th>Other</th><th>Won of all</th></tr></thead>
          <tbody>
            <tr v-for="r in rows" :key="r.source">
              <td data-label="Source"><strong>{{ r.source }}</strong></td>
              <td data-label="Lead">{{ r.lead }}</td><td data-label="Meeting">{{ r.meeting }}</td>
              <td data-label="Proposal">{{ r.proposal }}</td><td data-label="Won">{{ r.won }}</td>
              <td data-label="Other">{{ r.other }}</td><td data-label="Won of all">{{ rate(r) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="hint">Other is Nurture, Partner / referral and Lost.</p>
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
              <button type="button" class="secondary" @click="copy(l)">{{ copied === l.id ? 'Copied' : 'Copy link' }}<span class="sr-only"> for {{ l.label }}</span></button>
            </span>
          </li>
        </ul>
        <form v-if="session.isOwner" @submit.prevent="addLink">
          <label for="link-label">Name this link (for example LinkedIn post: accessibility)</label>
          <input id="link-label" v-model="label" maxlength="60" />
          <button type="submit" class="secondary" :disabled="busy || !label.trim()">Create tracked link</button>
        </form>
        <p class="hint">
          Labeling leads from these links needs the website form and Cal.com step, which is not built yet.
          Until then, type the link's name as the source when you add a lead by hand and it is counted here.
        </p>
      </section>

      <section class="panel" aria-labelledby="nl">
        <h2 id="nl">Newsletter</h2>
        <p><strong>Not built yet.</strong> Opt-in sign-up on your website, a consent record, and sending through Resend with one-click unsubscribe.</p>
      </section>
    </div>
  </template>
</template>
