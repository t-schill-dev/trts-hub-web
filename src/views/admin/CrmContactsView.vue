<script setup lang="ts">
import PortalIcon from '../../components/PortalIcon.vue';
import BaseInput from '../../ui/BaseInput.vue';
import BaseSelect from '../../ui/BaseSelect.vue';
import BaseButton from '../../ui/BaseButton.vue';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { CrmContactRow, CrmStage } from '../../contract';
import { PIPELINE_ENTRY_STAGES } from '../../contract';
import { CATEGORY_LABEL, ORIGIN_SHORT, STAGE_LABEL, categoryOf, followUp, portalStageText, type Category } from '../../lib/crm';
import { formatDateShort } from '../../lib/format';
import AddLeadForm from '../../components/AddLeadForm.vue';
import ContactQuickEdit from '../../components/ContactQuickEdit.vue';
import { site } from '../../config/site';
import { useSession } from '../../stores/session';
import '../../preview/preview.css';

const session = useSession();
const adding = ref(false);
async function added() {
  adding.value = false;
  rows.value = await adminApi.crmContacts();
}
const rows = ref<CrmContactRow[]>([]);
/** The row whose stage and follow-up are open for editing (owner only). */
const editing = ref('');
/** After a quick edit, refresh the list quietly so the row shows the new stage and follow-up. */
async function reload() {
  try { rows.value = await adminApi.crmContacts(); } catch { /* the row panel already said what went wrong */ }
}
const loading = ref(true);
const problem = ref('');
const tab = ref<'all' | Category>('all');
const q = ref('');
// Opened from the Funnel page, the filters arrive preselected in the address (?source=&stage=&year=&month=) and stay editable.
const route = useRoute() as ReturnType<typeof useRoute> | undefined;
const qs = (k: string) => (typeof route?.query[k] === 'string' ? (route.query[k] as string) : '');
// The Clients page links here with ?tab=past_client, where archived clients are restored.
if (qs('tab') === 'past_client') tab.value = 'past_client';
const NONE = '__none__';
const MULTI = '__multi__';
const fromFunnel = qs('from') === 'funnel';
const stagesFromFunnel = qs('stage').split(',').filter((x) => x in STAGE_LABEL);
const stageFilter = ref(stagesFromFunnel.length > 1 ? MULTI : (stagesFromFunnel[0] ?? ''));
const sourceFilter = ref(qs('source'));
const yearFilter = ref(/^\d{4}$/.test(qs('year')) ? qs('year') : '');
const monthFilter = ref(/^(1[0-2]|[1-9])$/.test(qs('month')) ? qs('month') : '');
/** The year and month a contact entered the funnel, in the business time zone like the Funnel page. */
const created = (r: CrmContactRow) => {
  if (!r.createdAt) return null;
  const p = new Intl.DateTimeFormat('en-US', { timeZone: site.timeZone, year: 'numeric', month: 'numeric' }).formatToParts(new Date(r.createdAt));
  return { y: p.find((x) => x.type === 'year')?.value ?? '', m: p.find((x) => x.type === 'month')?.value ?? '' };
};
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const tagFilter = ref('');
const boardFilter = ref<'' | 'off' | 'on'>('');
const emailFilter = ref<'' | 'has' | 'none'>('');
const rfpOnly = ref(false);
const isRfpRow = (r: { tags: string[] }) => r.tags.some((t) => t.trim().toLowerCase() === 'rfp');
/** Sort buttons: click one to sort by it, click it again to reverse, a third click puts the list back in its default order. */
const SORT_BUTTONS = [
  { key: 'name', label: 'Name', first: 'asc' },
  { key: 'follow', label: 'Next follow-up', first: 'asc' },
  { key: 'activity', label: 'Last activity', first: 'desc' },
  { key: 'stage', label: 'Stage', first: 'asc' },
] as const;
/** The column headers can sort too (same state as the buttons); two more columns sort only from the header. */
type SortKey = (typeof SORT_BUTTONS)[number]['key'] | 'contact' | 'source' | 'category';
const sortKey = ref<'' | SortKey>('');
const sortDir = ref<'asc' | 'desc'>('asc');
function sortClick(b: { key: SortKey; first: 'asc' | 'desc' }) {
  if (sortKey.value !== b.key) { sortKey.value = b.key; sortDir.value = b.first; return; }
  if (sortDir.value === b.first) { sortDir.value = b.first === 'asc' ? 'desc' : 'asc'; return; }
  sortKey.value = ''; sortDir.value = 'asc';
}
const sortWords = (b: { key: SortKey }) =>
  sortKey.value !== b.key ? '' : sortDir.value === 'asc' ? ', ascending' : ', descending';
const ariaSort = (key: SortKey) => (sortKey.value !== key ? 'none' : sortDir.value === 'asc' ? 'ascending' : 'descending');
const HEADS: Record<'name' | 'contact' | 'category' | 'stage' | 'source' | 'follow' | 'activity', { key: SortKey; first: 'asc' | 'desc'; label: string }> = {
  name: { key: 'name', first: 'asc', label: 'Organization' },
  contact: { key: 'contact', first: 'asc', label: 'Main contact' },
  category: { key: 'category', first: 'asc', label: 'Category' },
  stage: { key: 'stage', first: 'asc', label: 'Stage' },
  source: { key: 'source', first: 'asc', label: 'Source' },
  follow: { key: 'follow', first: 'asc', label: 'Next follow-up' },
  activity: { key: 'activity', first: 'desc', label: 'Last activity' },
};
const CATEGORY_ORDER: Category[] = ['lead', 'opportunity', 'client', 'past_client', 'later', 'closed'];
const STAGE_ORDER = Object.keys(STAGE_LABEL);
const tags = computed(() => [...new Set(rows.value.flatMap((r) => r.tags))].sort());
const followFilter = ref<'' | 'overdue' | 'today' | 'soon'>('');
const years = computed(() => [...new Set([...rows.value.map((r) => created(r)?.y ?? ''), yearFilter.value, String(new Date().getFullYear())].filter(Boolean))].sort().reverse());
const sources = computed(() => [...new Set(rows.value.map((r) => r.source).filter((x): x is string => !!x))].sort());
const stageOptions = Object.entries(STAGE_LABEL) as [CrmStage, string][];

onMounted(async () => {
  try {
    rows.value = await adminApi.crmContacts();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load contacts. Please reload.';
  } finally {
    loading.value = false;
  }
});

const tabs = [
  { key: 'all', label: 'All' }, { key: 'lead', label: 'Leads' }, { key: 'opportunity', label: 'Opportunities' },
  { key: 'client', label: 'Clients' }, { key: 'past_client', label: 'Past clients' }, { key: 'closed', label: 'Later' },
] as const;
const cat = (r: CrmContactRow) => categoryOf(r.lifecycle, r.stage);
// Later holds Nurture and Lost leads; Leads holds the rest of the lead stages.
const isLater = (r: CrmContactRow) => r.stage === 'nurture' || r.stage === 'lost';
const inTab = (r: CrmContactRow, t: 'all' | Category) =>
  t === 'all' ? true : t === 'closed' ? isLater(r) : cat(r) === t && !(t === 'lead' && isLater(r));
const count = (k: (typeof tabs)[number]['key']) => rows.value.filter((r) => inTab(r, k)).length;
const shown = computed(() =>
  rows.value.filter((r) =>
    inTab(r, tab.value) &&
    (!q.value || `${r.name} ${r.contactName ?? ''} ${r.emails.join(' ')} ${r.tags.join(' ')}`.toLowerCase().includes(q.value.toLowerCase())) &&
    (!stageFilter.value || (stageFilter.value === MULTI ? !!r.stage && stagesFromFunnel.includes(r.stage) : r.stage === stageFilter.value)) &&
    (!sourceFilter.value || (sourceFilter.value === NONE ? !r.source : r.source === sourceFilter.value)) &&
    (!yearFilter.value || created(r)?.y === yearFilter.value) &&
    (!monthFilter.value || created(r)?.m === monthFilter.value) &&
    (!tagFilter.value || r.tags.includes(tagFilter.value)) &&
    (!rfpOnly.value || isRfpRow(r)) &&
    (!boardFilter.value || (boardFilter.value === 'on') === onBoard(r)) &&
    (!emailFilter.value || (emailFilter.value === 'has') === (r.emails.length > 0)) &&
    (!followFilter.value || tone(r) === followFilter.value),
  ),
);
/** Sorting happens after filtering. Empty dates always go last, whichever way the list is sorted. */
const sorted = computed(() => {
  const list = [...shown.value];
  const dir = sortDir.value === 'asc' ? 1 : -1;
  const byText = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' });
  const byDate = (a: string | null, b: string | null) => (!a && !b ? 0 : !a ? 1 : !b ? -1 : dir * (a < b ? -1 : a > b ? 1 : 0));
  switch (sortKey.value) {
    case 'name': return list.sort((a, b) => dir * byText(a.name, b.name));
    case 'category': return list.sort((a, b) => dir * (CATEGORY_ORDER.indexOf(cat(a)) - CATEGORY_ORDER.indexOf(cat(b))) || byText(a.name, b.name));
    case 'contact': return list.sort((a, b) => (!a.contactName && !b.contactName ? 0 : !a.contactName ? 1 : !b.contactName ? -1 : dir * byText(a.contactName, b.contactName)) || byText(a.name, b.name));
    case 'source': return list.sort((a, b) => (!a.source && !b.source ? 0 : !a.source ? 1 : !b.source ? -1 : dir * byText(a.source, b.source)) || byText(a.name, b.name));
    case 'follow': return list.sort((a, b) => byDate(a.followUpOn, b.followUpOn) || byText(a.name, b.name));
    case 'activity': return list.sort((a, b) => byDate(a.lastActivityAt, b.lastActivityAt) || byText(a.name, b.name));
    case 'stage': return list.sort((a, b) => {
      const ia = a.stage ? STAGE_ORDER.indexOf(a.stage) : -1, ib = b.stage ? STAGE_ORDER.indexOf(b.stage) : -1;
      return (ia < 0 && ib < 0 ? 0 : ia < 0 ? 1 : ib < 0 ? -1 : dir * (ia - ib)) || byText(a.name, b.name);
    });
    default: return list;
  }
});
// ---- Paging, and ticking people to add to the pipeline (owner only) ----
const PAGE = 50;
const page = ref(1);
const pages = computed(() => Math.max(1, Math.ceil(shown.value.length / PAGE)));
const pageRows = computed(() => sorted.value.slice((page.value - 1) * PAGE, page.value * PAGE));
watch([tab, q, stageFilter, sourceFilter, yearFilter, monthFilter, followFilter, tagFilter, boardFilter, emailFilter, sortKey, sortDir, rfpOnly], () => { page.value = 1; });
const filtering = computed(() => !!(q.value || stageFilter.value || sourceFilter.value || yearFilter.value || monthFilter.value || followFilter.value || tagFilter.value || boardFilter.value || emailFilter.value || rfpOnly.value));
function clearFilters() { q.value = ''; stageFilter.value = ''; sourceFilter.value = ''; yearFilter.value = ''; monthFilter.value = ''; followFilter.value = ''; tagFilter.value = ''; boardFilter.value = ''; emailFilter.value = ''; rfpOnly.value = false; }
watch(pages, (n) => { if (page.value > n) page.value = n; });
/** On the board: has a deal that is not Lost. A lead with no deal, or only a Lost one, can be added. */
const onBoard = (r: CrmContactRow) => !!r.stage && r.stage !== 'lost';
const canAdd = (r: CrmContactRow) => r.lifecycle === 'lead' && !onBoard(r);
const MAX_ADD = 500;
const picked = ref<Set<string>>(new Set());
const pickedCount = computed(() => picked.value.size);
const pageEligible = computed(() => pageRows.value.filter(canAdd));
const allEligible = computed(() => sorted.value.filter(canAdd));
const pageAllPicked = computed(() => pageEligible.value.length > 0 && pageEligible.value.every((r) => picked.value.has(r.organizationId)));
function toggleRow(id: string, on: boolean) {
  const next = new Set(picked.value);
  if (on) next.add(id); else next.delete(id);
  picked.value = next;
}
function togglePage(on: boolean) {
  const next = new Set(picked.value);
  for (const r of pageEligible.value) { if (on) next.add(r.organizationId); else next.delete(r.organizationId); }
  picked.value = next;
}
function pickAllMatching() { picked.value = new Set(allEligible.value.slice(0, MAX_ADD).map((r) => r.organizationId)); }
// With nothing selected the bar is gone, so a pending limit question goes with it.
watch(pickedCount, (n) => { if (!n) confirmAdd.value = null; });
const addStage = ref<(typeof PIPELINE_ENTRY_STAGES)[number]>('to_contact');
const adding2 = ref(false);
const addNote = ref('');
const confirmAdd = ref<{ current: number; adding: number; limit: number } | null>(null);
async function addToPipeline(force = false) {
  adding2.value = true; problem.value = ''; addNote.value = '';
  try {
    const r = await adminApi.crmAddToPipeline({ organizationIds: [...picked.value], stage: addStage.value, force });
    if (r.needsConfirm) { confirmAdd.value = r.needsConfirm; return; }
    confirmAdd.value = null;
    const skipped = r.skipped.length;
    addNote.value = `Added ${r.added} to the pipeline (${STAGE_LABEL[r.stage]}).` + (skipped ? ` ${skipped} skipped: already on the board, not a lead, or not found.` : '');
    picked.value = new Set();
    rows.value = await adminApi.crmContacts();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not add them to the pipeline. Please try again.';
  } finally {
    adding2.value = false;
  }
}
const restoring = ref('');
const restored = ref('');
// Restore a past client: they become a client again. Portal access does not come back by itself; invite them again.
async function restore(r: CrmContactRow) {
  restoring.value = r.organizationId;
  problem.value = '';
  restored.value = '';
  try {
    await adminApi.archiveClient(r.organizationId, false);
    restored.value = `${r.name} is a client again. They do not have portal access yet: invite them again from their record, then start a project.`;
    rows.value = await adminApi.crmContacts();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That client was not restored. Please try again.';
  } finally {
    restoring.value = '';
  }
}
/**
 * The Stage cell. A past client's sales stage is over (it still reads Won), so it is not
 * repeated next to the Past client category: only the portal wording, when there is any.
 */
const stageText = (r: CrmContactRow) =>
  r.portalStage ? portalStageText(r.portalStage) : r.lifecycle === 'past_client' ? '' : r.stage ? STAGE_LABEL[r.stage] : '';
const tone = (r: CrmContactRow) => { const t = followUp(r.followUpOn).tone; return t === 'none' ? 'soon' : t; };
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Contacts</h1>
      <p class="lead-line">Everyone in one list: leads, opportunities, clients and past clients.</p>
    </div>
    <div v-if="session.isOwner" class="head-actions">
      <BaseButton type="button" @click="adding = !adding" :icon="adding ? 'close' : 'plus'">{{ adding ? 'Close' : 'Add contact' }}</BaseButton>
      <router-link class="button-link secondary" :to="{ name: 'admin-import' }" title="Add many contacts at once from a spreadsheet (CSV)"><PortalIcon name="download" />Import contacts</router-link>
    </div>
  </div>
  <AddLeadForm v-if="adding" @saved="added" @cancel="adding = false" />
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  <p v-if="restored" class="ok" role="status">{{ restored }}</p>
  <p v-if="loading" role="status">Loading contacts…</p>
  <template v-else>
    <div class="seg" role="group" aria-label="Show">
      <BaseButton v-for="t in tabs" :key="t.key" type="button" class="chip" :aria-pressed="tab === t.key"
        @click="tab = t.key">{{ t.label }} <span class="count">{{ count(t.key) }}</span></BaseButton>
    </div>
    <div class="sort-toggle" role="group" aria-label="Sort by">
      <span class="sort-label" aria-hidden="true">Sort by</span>
      <BaseButton v-for="b in SORT_BUTTONS" :key="b.key" type="button" class="chip sort-btn" :aria-pressed="sortKey === b.key" @click="sortClick(b)">
        <span class="sort-arrows" aria-hidden="true">{{ sortKey === b.key ? (sortDir === 'asc' ? '↑' : '↓') : '↕' }}</span>{{ b.label }}<span class="sr-only">{{ sortWords(b) }}</span>
      </BaseButton>
    </div>
    <p v-if="fromFunnel" class="hint">Opened from the Funnel with its filters. Change any of them below.</p>
    <div class="filter-bar">
      <div><label for="q">Search</label><BaseInput id="q" v-model="q" type="search" aria-describedby="q-hint" /><span id="q-hint" class="hint">Name, company, email or tag</span></div>
      <div><label for="source-filter">Source</label>
        <BaseSelect id="source-filter" v-model="sourceFilter">
          <option value="">All sources</option>
          <option :value="NONE">No source set</option>
          <option v-for="s2 in sources" :key="s2" :value="s2">{{ s2 }}</option>
        </BaseSelect>
      </div>
      <div><label for="follow-filter">Next follow-up</label>
        <BaseSelect id="follow-filter" v-model="followFilter">
          <option value="">Any</option>
          <option value="overdue">Overdue</option>
          <option value="today">Today</option>
          <option value="soon">Coming up</option>
        </BaseSelect>
      </div>
      <div><label for="board-filter">On the pipeline</label>
        <BaseSelect id="board-filter" v-model="boardFilter">
          <option value="">Everyone</option>
          <option value="off">Not on the pipeline</option>
          <option value="on">On the pipeline</option>
        </BaseSelect>
      </div>
      <div><label for="email-filter">Email</label>
        <BaseSelect id="email-filter" v-model="emailFilter">
          <option value="">Any</option>
          <option value="has">Has an email</option>
          <option value="none">No email (contact form only)</option>
        </BaseSelect>
      </div>
      <div v-if="tags.length"><label for="tag-filter">Tag</label>
        <BaseSelect id="tag-filter" v-model="tagFilter">
          <option value="">All tags</option>
          <option v-for="t in tags" :key="t" :value="t">{{ t }}</option>
        </BaseSelect>
      </div>
      <div><label for="stage-filter">Stage</label>
        <BaseSelect id="stage-filter" v-model="stageFilter">
          <option value="">All stages</option>
          <option v-if="stageFilter === MULTI" :value="MULTI">{{ stagesFromFunnel.length }} stages (from Funnel)</option>
          <option v-for="[key, label] in stageOptions" :key="key" :value="key">{{ label }}</option>
        </BaseSelect>
      </div>
      <div><label for="year-filter">Year added</label>
        <BaseSelect id="year-filter" v-model="yearFilter">
          <option value="">All years</option>
          <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
        </BaseSelect></div>
      <div><label for="month-filter">Month added</label>
        <BaseSelect id="month-filter" v-model="monthFilter">
          <option value="">All months</option>
          <option v-for="(m, i) in MONTH_NAMES" :key="m" :value="String(i + 1)">{{ m }}</option>
        </BaseSelect></div>
      <div class="filter-check"><label class="radio"><input v-model="rfpOnly" type="checkbox" /> RFP only</label></div>
      <div v-if="filtering" class="filter-clear"><BaseButton type="button" variant="secondary" class="compact" @click="clearFilters" icon="close">Clear filters</BaseButton></div>
    </div>
    <section class="wide-card contact-list">
      <p class="hint" role="status">{{ shown.length }} contacts. Select a name to open the record.</p>
      <p v-if="addNote" class="ok" role="status">{{ addNote }}</p>
      <p v-if="session.isOwner && shown.length && !allEligible.length" class="hint" id="why-no-select">
        Nobody in this list can be added to the pipeline. Only leads that are not on the pipeline yet can be ticked; clients, past clients and leads already on the board cannot.
      </p>
      <div v-if="session.isOwner && pickedCount" class="select-bar" role="region" aria-label="Add to the pipeline">
        <template v-if="pickedCount">
          <strong>{{ pickedCount }} selected</strong>
          <label for="add-stage" class="sr-only">Add them as</label>
          <BaseSelect id="add-stage" v-model="addStage">
            <option v-for="s2 in PIPELINE_ENTRY_STAGES" :key="s2" :value="s2">{{ STAGE_LABEL[s2] }}</option>
          </BaseSelect>
          <BaseButton type="button" :disabled="adding2" @click="addToPipeline(false)" icon="plus">{{ adding2 ? 'Adding…' : 'Add to pipeline' }}</BaseButton>
          <BaseButton type="button" variant="secondary" @click="picked = new Set(); confirmAdd = null" icon="close">Clear</BaseButton>
        </template>
        <BaseButton v-if="allEligible.length > pageEligible.length" type="button" variant="secondary" @click="pickAllMatching">
          Select all {{ Math.min(allEligible.length, MAX_ADD) }} who can be added{{ allEligible.length > MAX_ADD ? ` (the first ${MAX_ADD})` : '' }}
        </BaseButton>
        <div v-if="confirmAdd" class="confirm-limit" role="alertdialog" aria-labelledby="limit-title" @keydown.esc="confirmAdd = null">
          <p id="limit-title"><strong>{{ STAGE_LABEL[addStage] }} would hold {{ confirmAdd.current + confirmAdd.adding }}, and the limit is {{ confirmAdd.limit }}.</strong>
            It holds {{ confirmAdd.current }} now. Adding {{ confirmAdd.adding }} more keeps the board long. Add them anyway?</p>
          <BaseButton type="button" :disabled="adding2" @click="addToPipeline(true)" icon="plus">Add anyway</BaseButton>
          <BaseButton type="button" variant="secondary" @click="confirmAdd = null" icon="close">Cancel</BaseButton>
        </div>
      </div>
      <div class="table-wrap">
        <table class="stack-table" :class="{ 'no-pick': !session.isOwner }">
          <thead><tr><th v-if="session.isOwner" class="pick-col"><input id="pick-page" type="checkbox" :checked="pageAllPicked" :disabled="!pageEligible.length" :aria-describedby="allEligible.length ? undefined : 'why-no-select'" :title="pageEligible.length ? undefined : 'Only leads that are not on the pipeline yet can be selected'" @change="togglePage(($event.target as HTMLInputElement).checked)" /><label for="pick-page" class="sr-only">Select everyone on this page who can be added</label></th><th :aria-sort="ariaSort('name')"><BaseButton type="button" class="th-sort" @click="sortClick(HEADS.name)">{{ HEADS.name.label }}<span class="sort-arrows" aria-hidden="true">{{ sortKey === 'name' ? (sortDir === 'asc' ? '↑' : '↓') : '↕' }}</span></BaseButton></th><th class="hide-phone" :aria-sort="ariaSort('contact')"><BaseButton type="button" class="th-sort" @click="sortClick(HEADS.contact)">{{ HEADS.contact.label }}<span class="sort-arrows" aria-hidden="true">{{ sortKey === 'contact' ? (sortDir === 'asc' ? '↑' : '↓') : '↕' }}</span></BaseButton></th><th class="hide-phone" :aria-sort="ariaSort('category')"><BaseButton type="button" class="th-sort" @click="sortClick(HEADS.category)">{{ HEADS.category.label }}<span class="sort-arrows" aria-hidden="true">{{ sortKey === 'category' ? (sortDir === 'asc' ? '↑' : '↓') : '↕' }}</span></BaseButton></th><th :aria-sort="ariaSort('stage')"><BaseButton type="button" class="th-sort" @click="sortClick(HEADS.stage)">{{ HEADS.stage.label }}<span class="sort-arrows" aria-hidden="true">{{ sortKey === 'stage' ? (sortDir === 'asc' ? '↑' : '↓') : '↕' }}</span></BaseButton></th><th class="hide-phone" :aria-sort="ariaSort('source')"><BaseButton type="button" class="th-sort" @click="sortClick(HEADS.source)">{{ HEADS.source.label }}<span class="sort-arrows" aria-hidden="true">{{ sortKey === 'source' ? (sortDir === 'asc' ? '↑' : '↓') : '↕' }}</span></BaseButton></th><th :aria-sort="ariaSort('follow')"><BaseButton type="button" class="th-sort" @click="sortClick(HEADS.follow)">{{ HEADS.follow.label }}<span class="sort-arrows" aria-hidden="true">{{ sortKey === 'follow' ? (sortDir === 'asc' ? '↑' : '↓') : '↕' }}</span></BaseButton></th><th class="hide-phone" :aria-sort="ariaSort('activity')"><BaseButton type="button" class="th-sort" @click="sortClick(HEADS.activity)">{{ HEADS.activity.label }}<span class="sort-arrows" aria-hidden="true">{{ sortKey === 'activity' ? (sortDir === 'asc' ? '↑' : '↓') : '↕' }}</span></BaseButton></th><th v-if="tab === 'past_client'"><span class="sr-only">Restore</span></th><th v-else-if="session.isOwner" class="hide-phone"><span class="sr-only">Edit</span></th></tr></thead>
          <tbody>
            <template v-for="r in pageRows" :key="r.organizationId">
            <tr :class="{ editing: editing === r.organizationId }">
              <td v-if="session.isOwner" class="pick-col" data-label="Select">
                <template v-if="canAdd(r)">
                  <input :id="`pick-${r.organizationId}`" type="checkbox" :checked="picked.has(r.organizationId)" @change="toggleRow(r.organizationId, ($event.target as HTMLInputElement).checked)" />
                  <label :for="`pick-${r.organizationId}`" class="sr-only">Select {{ r.name }} to add to the pipeline</label>
                </template>
              </td>
              <td data-label="Organization">
                <router-link :to="{ name: 'admin-contact', params: { id: r.organizationId } }"><strong>{{ r.name }}</strong></router-link>
                <div v-if="r.tags.length" class="row-sub"><span v-if="isRfpRow(r)" class="tag tag-waiting">RFP</span> {{ r.tags.filter((t) => t.trim().toLowerCase() !== 'rfp').join(' · ') }}</div>
              </td>
              <td class="hide-phone" data-label="Main contact"><template v-if="r.contactName">{{ r.contactName }}</template><span v-else class="hint">Not chosen</span></td>
              <td class="hide-phone" data-label="Category"><span class="tag" :class="`tag-${cat(r).replace('_', '-')}`">{{ CATEGORY_LABEL[cat(r)] }}</span></td>
              <td data-label="Stage" :class="{ blank: !stageText(r) }">{{ stageText(r) }}</td>
              <td class="hide-phone" data-label="Source"><template v-if="r.source">{{ r.source }}</template><span v-else class="row-sub">No source</span><div v-if="r.origin" class="row-sub">Reached out: {{ ORIGIN_SHORT[r.origin] }}</div></td>
              <td class="nowrap" data-label="Next follow-up"><span v-if="r.followUpOn" class="tag" :class="`tag-${tone(r)}`">{{ followUp(r.followUpOn).text }}</span><span v-else class="hint">None</span></td>
              <td class="hide-phone nowrap" data-label="Last activity">{{ r.lastActivityAt ? formatDateShort(r.lastActivityAt) : '' }}</td>
              <td v-if="tab === 'past_client'" data-label="Restore">
                <BaseButton type="button" variant="secondary" class="compact" :disabled="restoring === r.organizationId" @click="restore(r)" icon="undo">Restore<span class="sr-only"> {{ r.name }}</span></BaseButton>
              </td>
              <td v-else-if="session.isOwner" class="hide-phone" data-label="Edit">
                <BaseButton type="button" variant="secondary" class="compact" :aria-expanded="editing === r.organizationId"
                  @click="editing = editing === r.organizationId ? '' : r.organizationId" :icon="editing === r.organizationId ? 'check' : 'pencil'">
                  {{ editing === r.organizationId ? 'Done' : 'Edit' }}<span class="sr-only"> stage and follow-up for {{ r.name }}</span>
                </BaseButton>
              </td>
            </tr>
            <tr v-if="editing === r.organizationId" class="quick-edit-row">
              <td :colspan="session.isOwner ? 9 : 8">
                <ContactQuickEdit :organization-id="r.organizationId" :name="r.name" @changed="reload" @close="editing = ''" />
              </td>
            </tr>
            </template>
          </tbody>
        </table>
      </div>
      <nav v-if="pages > 1" class="pager" aria-label="Pages of contacts">
        <BaseButton type="button" variant="secondary" class="compact" :disabled="page <= 1" @click="page--" icon="arrowLeft">Previous<span class="sr-only"> page</span></BaseButton>
        <span role="status">Page {{ page }} of {{ pages }}</span>
        <BaseButton type="button" variant="secondary" class="compact" :disabled="page >= pages" @click="page++" icon="arrowRight">Next<span class="sr-only"> page</span></BaseButton>
      </nav>
      <p v-if="!shown.length" class="note">Nothing here yet.</p>
    </section>
  </template>
</template>

<style scoped>
thead th { vertical-align: middle; }
/* Column headers that sort: they look like the header text, with a small arrow. */
.th-sort { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; gap: 0.375rem; font: inherit; font-weight: 700; color: inherit; min-height: 44px; }
.th-sort:hover:not(:disabled) { background: none; color: inherit; text-decoration: underline; }
.th-sort:focus-visible { outline: 3px solid var(--navy); outline-offset: 2px; }
th[aria-sort='ascending'] .th-sort, th[aria-sort='descending'] .th-sort { color: var(--navy); }
th[aria-sort='none'] .sort-arrows { opacity: 0.55; }
.sort-toggle { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem 1rem; margin: 0 0 1rem; }
/* The sort buttons show at every width: the header row is gone (see the row cards below). */
.sort-label { font-size: var(--text-caption); font-weight: 600; margin-right: 0.25rem; }
.sort-btn { margin: 0; display: inline-flex; align-items: center; gap: 0.375rem; }
/* A fixed box, so the button does not change width when the arrow flips. */
.sort-arrows { font-size: 1.1em; line-height: 1; display: inline-block; width: 1.25em; text-align: center; }
/* Space around the buttons: the header pair, the Clear filters button, the selection bar and the pager. */
.page-head .head-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; margin-top: 0.5rem; }
.seg { gap: 0.75rem 1rem; margin-bottom: 1.25rem; }

.filter-clear, .filter-check { display: flex; align-items: flex-end; }
.filter-clear button { margin: 0; }
.select-bar button { margin: 0.25rem 0; }
.confirm-limit button { margin: 0.25rem 0; }
.pager button { margin: 0.5rem 0; }
td button.compact { margin: 0.25rem 0; }
tr.editing > td { border-bottom: 0; }
.pick-col { width: 1%; }
.pick-col input[type='checkbox'] { width: 1.5rem; height: 1.5rem; min-height: 0; }
@media (max-width: 47.99rem) {
  /* The narrow 1% desktop column must not squeeze the stacked "Select:" row. */
  .stack-table td.pick-col { width: 100%; display: flex; align-items: center; gap: 0.5rem; }
  .pick-col input[type='checkbox'] { width: 2.75rem; height: 2.75rem; flex: none; }
}
.select-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; padding: 0.75rem; margin: 0 0 0.75rem; background: var(--sand-bg); border: 1px solid var(--sand-edge); border-radius: 8px; }
.select-bar select { width: auto; }
.confirm-limit { flex-basis: 100%; display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; }
.confirm-limit p { margin: 0; flex-basis: 100%; }
.pager { display: flex; align-items: center; justify-content: center; gap: 1rem; margin-top: 1rem; }
/* Row buttons (Edit, Restore) never wrap onto two lines. */
td[data-label='Edit'], td[data-label='Restore'] { width: 1%; white-space: nowrap; }
/* Dates stay on one line. */
td.nowrap { white-space: nowrap; }
/* On a phone the name is a 44px target. */
@media (max-width: 47.99rem) {
  td[data-label='Organization'] > a { display: inline-flex; align-items: center; min-height: 44px; }
}
.quick-edit-row > td { padding-top: 0; }
@media (max-width: 48rem) { .quick-edit-row > td::before { display: none; } }

/* ---- Row cards (same look as All clients and Project stages): no header row, no card around the list. ----
   Each contact is one white row; the values carry their own small label. The column headers stay in the page
   for screen readers, hidden the same way as on a phone. */
.contact-list { background: none; border: 0; padding: 0; }
.contact-list .table-wrap { overflow: visible; }
.contact-list > .hint { margin-bottom: .75rem; }
@media (min-width: 768px) {
  .stack-table thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .stack-table, .stack-table tbody { display: block; width: 100%; }
  .stack-table tr {
    display: grid; grid-template-columns: 2.75rem minmax(0, 1.75fr) minmax(0, .9fr) 6.5rem minmax(0, 1fr) minmax(0, 1.7fr) 6.5rem 5.5rem auto;
    gap: .25rem 1.25rem; align-items: center; margin: 0 0 .5rem; padding: .875rem 1.25rem;
    background: var(--white); border: 1px solid var(--line); border-radius: var(--radius-panel);
  }
  .stack-table.no-pick tr { grid-template-columns: minmax(0, 1.75fr) minmax(0, .9fr) 6.5rem minmax(0, 1fr) minmax(0, 1.7fr) 6.5rem 5.5rem auto; }
  .stack-table .tag { border-radius: 999px; padding: 0 .6rem; }
  .stack-table td[data-label='Source'] .row-sub { white-space: nowrap; }
  .stack-table td { display: block; padding: 0; border: 0; min-width: 0; }
  .stack-table td.blank { display: block; }
  .stack-table td[data-label='Select'] { width: auto; }
  /* The small label above each value, instead of a column header. */
  .stack-table td[data-label='Main contact']::before, .stack-table td[data-label='Category']::before, .stack-table td[data-label='Stage']::before,
  .stack-table td[data-label='Source']::before, .stack-table td[data-label='Next follow-up']::before, .stack-table td[data-label='Last activity']::before {
    content: attr(data-label); display: block; font-size: var(--text-caption); font-weight: 400; color: var(--muted); margin-bottom: .15rem;
  }
  .stack-table td[data-label='Edit'], .stack-table td[data-label='Restore'] { width: auto; text-align: right; }
  .stack-table td[data-label='Edit'] button, .stack-table td[data-label='Restore'] button { margin: 0; }
  .stack-table td[data-label='Organization'] { align-self: center; }
  .stack-table td[data-label='Organization'] > a { text-decoration: none; font-family: var(--font-serif); font-size: var(--text-subtitle); }
  .stack-table td[data-label='Organization'] > a:hover { text-decoration: underline; text-underline-offset: 3px; }
  .stack-table tr.quick-edit-row { display: block; margin: -.25rem 0 .5rem; padding: .75rem 1.25rem; background: var(--ground); }
  .stack-table tr.quick-edit-row > td { padding: 0; }
  .stack-table tr.editing { margin-bottom: 0; border-bottom-left-radius: 0; border-bottom-right-radius: 0; }
}
</style>
