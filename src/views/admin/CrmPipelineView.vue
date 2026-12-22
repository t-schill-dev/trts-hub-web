<script setup lang="ts">
import PortalIcon from '../../components/PortalIcon.vue';
import BaseInput from '../../ui/BaseInput.vue';
import FilterMenu from '../../components/FilterMenu.vue';
import BaseSelect from '../../ui/BaseSelect.vue';
import BaseButton from '../../ui/BaseButton.vue';
import { useFormCheck } from '../../lib/formCheck';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { CrmBoardCard, CrmStage, QuietLead } from '../../contract';
import { BOARD_GROUPS, LOST_REASONS, RFP_STAGES, STAGE_LABEL, dropTargets, followUp, portalStageText } from '../../lib/crm';
import { site } from '../../config/site';
import { useSession } from '../../stores/session';
import { formatMoney, formatDate, formatDateTime, formatCalendarShort } from '../../lib/format';
import MoveStage from '../../components/MoveStage.vue';
import OutreachButton from '../../components/OutreachButton.vue';
import ClaudeReports from '../../components/ClaudeReports.vue';
import ProposalSend from '../../components/ProposalSend.vue';
import ProposalValue from '../../components/ProposalValue.vue';
import '../../preview/preview.css';

/** Validate on submit: buttons stay enabled and say what is missing. */
const check = useFormCheck();
const session = useSession();
const cards = ref<CrmBoardCard[]>([]);
const loading = ref(true);
const problem = ref('');
const source = ref('');
// Drag and drop (owner only). Picking a card up shows where it can go, stacked over the board.
// The Move to menu on each card does the same job for keyboards and touch screens.
const dragging = ref<CrmBoardCard | null>(null);
const targets = computed(() => (dragging.value ? dropTargets(dragging.value.stage, dragging.value.isRfp) : []));
const copied = ref('');
function startDrag(card: CrmBoardCard, e: DragEvent) {
  dragging.value = card;
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', card.dealId);
  }
}
let lastDragEnd = 0;
function endDrag() {
  dragging.value = null;
  lastDragEnd = Date.now();
}
// Clicking a card (not its name, menus or buttons) opens a details panel. A drag never opens it: the browser
// sends no click after a drag, and a click within a moment of a drop is ignored as well.
const detail = ref<CrmBoardCard | null>(null);
function openCard(card: CrmBoardCard, e: Event) {
  if (Date.now() - lastDragEnd < 300) return;
  const t = e.target as HTMLElement | null;
  if (t?.closest('a, button, select, input, textarea, summary, details, label, form')) return;
  detail.value = card;
  syncDetailForm();
}
// Owner: the details panel is also the editor (works on a phone, where cards cannot be dragged): stage, value,
// follow-up date and next step. Everything else about the lead is edited on its contact page.
const detailFollowOn = ref('');
const detailNextStep = ref('');
const detailBusy = ref(false);
function syncDetailForm() {
  detailFollowOn.value = detail.value?.followUpOn ?? '';
  detailNextStep.value = detail.value?.nextStep ?? '';
}
async function saveDetailFollowUp() {
  const card = detail.value;
  if (!card) return;
  detailBusy.value = true;
  problem.value = '';
  try {
    await adminApi.crmSetFollowUp(card.dealId, detailFollowOn.value || null, detailNextStep.value);
    await load();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not save the follow-up. Please try again.';
  } finally {
    detailBusy.value = false;
  }
}
const detailCall = computed(() => (detail.value ? nextCall.value[detail.value.organizationId] ?? null : null));
// Drop straight onto a column. The column under the pointer is highlighted while a card is held.
const hoverStage = ref<CrmStage | null>(null);
function overColumn(e: DragEvent, stage: CrmStage) {
  if (!dragging.value) return;
  if (!targets.value.includes(stage)) return;
  e.preventDefault();
  hoverStage.value = stage;
}
// Lost is not a normal drop target (it needs a reason). Dropping a card on the Lost list asks for one first.
const lostCard = ref<CrmBoardCard | null>(null);
const lostPick = ref<string>(LOST_REASONS[0]);
function overLost(e: DragEvent) {
  if (!dragging.value || dragging.value.stage === 'lost') return;
  e.preventDefault();
  hoverStage.value = 'lost';
}
function dropLost() {
  hoverStage.value = null;
  const card = dragging.value;
  dragging.value = null;
  if (card && card.stage !== 'lost') {
    lostCard.value = card;
    lostPick.value = LOST_REASONS[0];
  }
}
async function confirmLost() {
  const card = lostCard.value;
  if (!card) return;
  lostCard.value = null;
  await move(card, 'lost', lostPick.value);
}
async function dropOn(stage: CrmStage) {
  hoverStage.value = null;
  const card = dragging.value;
  dragging.value = null;
  if (card && stage !== card.stage && dropTargets(card.stage, card.isRfp).includes(stage)) await move(card, stage);
}
// The RFP section has its own columns. Same rules: Lost asks for a reason first (the form shows in the Lost column).
const hoverRfp = ref<CrmStage | null>(null);
function overRfp(e: DragEvent, stage: CrmStage) {
  const card = dragging.value;
  if (!card || !card.isRfp || card.stage === stage) return;
  if (stage !== 'lost' && !targets.value.includes(stage)) return;
  e.preventDefault();
  hoverRfp.value = stage;
}
async function dropRfp(stage: CrmStage) {
  hoverRfp.value = null;
  const card = dragging.value;
  dragging.value = null;
  if (!card || !card.isRfp || card.stage === stage) return;
  if (stage === 'lost') { lostCard.value = card; lostPick.value = LOST_REASONS[0]; return; }
  if (dropTargets(card.stage, true).includes(stage)) await move(card, stage);
}
async function copyProjectCall(id: string) {
  try {
    await navigator.clipboard.writeText(site.projectCallUrl);
    copied.value = id;
  } catch {
    problem.value = 'Could not copy. The project call link is ' + site.projectCallUrl;
  }
}

// Booked calls from Cal.com, by organization (the soonest one). Comes from the same list as Today.
const nextCall = ref<Record<string, string>>({});
async function load() {
  try {
    // Once a Won lead is added as a client it leaves the pipeline and lives in Clients.
    cards.value = (await adminApi.crmBoard()).filter((c) => c.lifecycle === 'lead');
    if (detail.value) detail.value = cards.value.find((c) => c.dealId === detail.value!.dealId) ?? null;
    syncDetailForm();
    problem.value = '';
    try {
      const today = await adminApi.crmToday();
      const map: Record<string, string> = {};
      for (const k of [...today.calls].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) {
        map[k.organizationId] ??= k.startsAt;
      }
      nextCall.value = map;
    } catch {
      nextCall.value = {};
    }
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load the pipeline. Please reload.';
  } finally {
    loading.value = false;
  }
}
onMounted(load);

// Contacts with the RFP label have their own four stages and their own section below the board.
const inRfp = (c: CrmBoardCard) => c.isRfp && RFP_STAGES.includes(c.stage);
// One card per contact: an earlier Lost or expired deal is not shown while the same contact has an open one.
const openRfpOrgs = computed(() => new Set(cards.value.filter((c) => inRfp(c) && c.stage !== 'lost' && c.stage !== 'rfp_expired').map((c) => c.organizationId)));
const rfpCards = computed(() => cards.value.filter((c) => inRfp(c) && !((c.stage === 'lost' || c.stage === 'rfp_expired') && openRfpOrgs.value.has(c.organizationId)) && (!source.value || c.source === source.value)));
const rfpColumns = computed(() => (['rfp_applied', 'rfp_expired', 'won', 'lost'] as CrmStage[]).map((stage) => ({ stage, cards: rfpCards.value.filter((c) => c.stage === stage) })));
const regularCards = computed(() => cards.value.filter((c) => !inRfp(c)));
const sources = computed(() => [...new Set(cards.value.map((c) => c.source).filter((s): s is string => !!s))]);
// Nurture shows only leads with a follow-up date in the next 30 days (or overdue), unless "Show all" is on.
const showAllNurture = ref(false);
const NURTURE_WINDOW_DAYS = 30;
function nurtureRelevant(c: CrmBoardCard): boolean {
  if (!c.followUpOn) return true; // no date yet: still needs a decision, so it stays visible
  const limit = new Date();
  limit.setDate(limit.getDate() + NURTURE_WINDOW_DAYS);
  return c.followUpOn <= limit.toISOString().slice(0, 10);
}
const nurtureHidden = computed(() =>
  showAllNurture.value ? 0 : regularCards.value.filter((c) => c.stage === 'nurture' && !nurtureRelevant(c)).length);
// Won and Lost share one small Closed column (both are only temporary on the board).
const closedCards = (stage: CrmStage) => regularCards.value.filter((c) => c.stage === stage && (!source.value || c.source === source.value));
const closedWon = computed(() => closedCards('won'));
const closedLost = computed(() => closedCards('lost'));
const columns = computed(() =>
  BOARD_GROUPS.flatMap((g) => g.stages.filter((stage) => stage !== 'won').map((stage) => ({
    stage,
    group: g.label,
    first: g.stages.filter((x) => x !== 'won')[0] === stage,
    cards: regularCards.value.filter((c) =>
      c.stage === stage
      && (!source.value || c.source === source.value)
      && (stage !== 'nurture' || showAllNurture.value || nurtureRelevant(c))),
  }))),
);

// Phones: stages are folding sections, one row per stage with its count; tap a row to open its cards. It starts with
// the first stage that has cards open. From 48rem up the whole board shows, and a Stage dropdown narrows it to one stage.
const phoneOpen = ref<Set<CrmStage> | null>(null);
const phoneStages = computed(() => [
  ...columns.value.map((c) => ({ stage: c.stage, label: STAGE_LABEL[c.stage], count: c.cards.length })),
  { stage: 'won' as CrmStage, label: 'Won', count: closedWon.value.length },
  { stage: 'lost' as CrmStage, label: 'Lost', count: closedLost.value.length },
]);
const firstFilled = computed<CrmStage>(() => phoneStages.value.find((s) => s.count)?.stage ?? 'to_contact');
const phoneIsOpen = (stage: CrmStage) => (phoneOpen.value ? phoneOpen.value.has(stage) : stage === firstFilled.value);
function togglePhone(stage: CrmStage) {
  const next = new Set<CrmStage>(phoneOpen.value ?? [firstFilled.value]);
  if (next.has(stage)) next.delete(stage); else next.add(stage);
  phoneOpen.value = next;
}
// Desktop: the Stage dropdown. Empty means every stage.
const stageShown = ref<'' | CrmStage>('');
const deskOff = (stage: CrmStage) => !!stageShown.value && stageShown.value !== stage;

// Nurture popup: after a card lands in Nurture, set a follow-up or archive it with a reason.
const nurtureCard = ref<CrmBoardCard | null>(null);
const nurtureDate = ref('');
const archiveReason = ref<string>(LOST_REASONS[0]);
// A moved card arrives from the side it came from: from the left when it moves on, from the right when it goes
// back, so a step forward and a step back animate the same way. (Only transform and opacity; off with reduced motion.)
const STAGE_RANK = computed(() => [...columns.value.map((c) => c.stage), 'won', 'lost'] as CrmStage[]);
const arrived = ref<{ dealId: string; from: 'left' | 'right' } | null>(null);
let arrivedTimer: ReturnType<typeof setTimeout> | undefined;
function noteArrival(card: CrmBoardCard, stage: CrmStage) {
  const rank = STAGE_RANK.value;
  arrived.value = { dealId: card.dealId, from: rank.indexOf(stage) >= rank.indexOf(card.stage) ? 'left' : 'right' };
  clearTimeout(arrivedTimer);
  arrivedTimer = setTimeout(() => { arrived.value = null; }, 600);
}
const arrivalClass = (d: CrmBoardCard) => (arrived.value?.dealId === d.dealId ? `m-from-${arrived.value.from}` : undefined);
onBeforeUnmount(() => clearTimeout(arrivedTimer));

async function move(card: CrmBoardCard, stage: CrmStage, lostReason?: string) {
  problem.value = '';
  try {
    await adminApi.crmMoveStage(card.dealId, stage, lostReason);
    noteArrival(card, stage);
    await load();
    if (stage === 'nurture') {
      nurtureCard.value = card;
      nurtureDate.value = '';
    }
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not move that card. Please try again.';
  }
}
async function saveNurtureFollowUp() {
  const card = nurtureCard.value;
  if (!card || !nurtureDate.value) return;
  try {
    await adminApi.crmSetFollowUp(card.dealId, nurtureDate.value, card.nextStep ?? '');
    nurtureCard.value = null;
    await load();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not save the follow-up. Please try again.';
  }
}
// Moved there by mistake: put the card back where it came from (the card still holds its earlier stage).
async function undoNurture() {
  const card = nurtureCard.value;
  nurtureCard.value = null;
  if (card && card.stage !== 'lost' && card.stage !== 'nurture') await move(card, card.stage);
}
async function archiveNurture() {
  const card = nurtureCard.value;
  if (!card) return;
  nurtureCard.value = null;
  await move(card, 'lost', archiveReason.value);
}

// ---- Short columns: 8 cards, the rest in a side list ("Show N more") ----
const CARDS_SHOWN = 8;
const sideList = ref<CrmStage | null>(null);
const visibleCards = (stage: CrmStage, all: CrmBoardCard[]) => all.slice(0, CARDS_SHOWN);
const sideCol = computed(() => columns.value.find((c) => c.stage === sideList.value) ?? null);
function openSide(stage: CrmStage) { sideList.value = stage; }
const LIMIT: Partial<Record<CrmStage, number>> = { to_contact: 25, contacted: 25 };
const overLimit = (stage: CrmStage, n: number) => (LIMIT[stage] !== undefined && n > (LIMIT[stage] as number));

// ---- Quiet leads: 21 days with nothing, offered for Nurture. Always one click, never automatic. ----
const quiet = ref<QuietLead[]>([]);
const quietOpen = ref(false);
const quietOff = ref<Set<string>>(new Set());
const quietBusy = ref(false);
async function loadQuiet() {
  try { quiet.value = await adminApi.crmQuietLeads(); } catch { quiet.value = []; }
}
onMounted(loadQuiet);
const quietPicked = computed(() => quiet.value.filter((q) => !quietOff.value.has(q.dealId)));
const outreachDrafted = ref(false);
function toggleQuiet(id: string, on: boolean) {
  const next = new Set(quietOff.value);
  if (on) next.delete(id); else next.add(id);
  quietOff.value = next;
}
async function moveQuiet() {
  quietBusy.value = true; problem.value = '';
  try {
    await adminApi.crmMoveStages({ dealIds: quietPicked.value.map((q) => q.dealId), stage: 'nurture' });
    quietOpen.value = false; quietOff.value = new Set();
    await load(); await loadQuiet();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not move them. Please try again.';
  } finally {
    quietBusy.value = false;
  }
}
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Pipeline</h1>
      <p class="lead-line">Lead, then Opportunity, then Client. Each move is logged on the record.</p>
    </div>
    <div v-if="session.isOwner" class="head-actions">
      <router-link class="button-link" :to="{ name: 'organizations' }" title="Pick contacts that are not on the board yet and add them"><PortalIcon name="plus" />Add from Contacts</router-link>
    </div>
  </div>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  <template v-if="session.isOwner">
    <OutreachButton :is-owner="session.isOwner" @drafted="outreachDrafted = true" />
    <p v-if="outreachDrafted" class="ok" role="status">Drafts are ready. <router-link :to="{ name: 'admin-email', query: { tab: 'drafts' } }">Review them in Email, Drafts</router-link>.</p>
    <ClaudeReports part="reports" @applied="load" />
  </template>
  <section v-if="session.isOwner && quiet.length" class="quiet-prompt" aria-labelledby="quiet-title">
    <h2 id="quiet-title">{{ quiet.length }} {{ quiet.length === 1 ? 'lead has' : 'leads have' }} been quiet for 21 days</h2>
    <p>Nothing has happened on them in three weeks. Moving them to Nurture makes room on the board. Nothing moves until you say so.</p>
    <BaseButton v-if="!quietOpen" type="button" @click="quietOpen = true" icon="eye" title="Review leads with no activity for 21 days and choose which to move to Nurture">Review</BaseButton>
    <template v-else>
      <ul class="quiet-list">
        <li v-for="q in quiet" :key="q.dealId">
          <input :id="`q-${q.dealId}`" type="checkbox" :checked="!quietOff.has(q.dealId)" @change="toggleQuiet(q.dealId, ($event.target as HTMLInputElement).checked)" />
          <label :for="`q-${q.dealId}`">{{ q.organizationName }} <span class="row-sub">{{ STAGE_LABEL[q.stage] }} · {{ q.daysQuiet }} days quiet</span></label>
        </li>
      </ul>
      <div class="row-actions">
        <BaseButton type="button" :disabled="quietBusy || !quietPicked.length" @click="moveQuiet" icon="arrowRight">Move {{ quietPicked.length }} to Nurture</BaseButton>
        <BaseButton type="button" variant="secondary" @click="quietOpen = false" icon="close">Not now</BaseButton>
      </div>
    </template>
  </section>

  <p v-if="loading" role="status">Loading the pipeline…</p>
  <template v-else>
    <FilterMenu v-if="sources.length" :active="source ? 1 : 0">
      <div class="fm-group">
        <label class="fm-label" for="src">Source</label>
        <BaseSelect id="src" v-model="source">
          <option value="">All sources</option>
          <option v-for="s in sources" :key="s">{{ s }}</option>
        </BaseSelect>
      </div>
    </FilterMenu>
    <p v-if="!cards.length" class="note">No leads yet. {{ session.isOwner ? 'Open Contacts, tick the people you want, and choose Add to pipeline.' : 'Leads the owner adds show here.' }}</p>
    <p v-if="nurtureHidden || showAllNurture" class="note">
      <BaseButton type="button" variant="secondary" :aria-pressed="showAllNurture" @click="showAllNurture = !showAllNurture">
        {{ showAllNurture ? 'Relevant only' : `Show all (${nurtureHidden} hidden)` }}
      </BaseButton>
    </p>
    <div class="stage-pick">
      <label for="stage-pick">Stage</label>
      <BaseSelect id="stage-pick" v-model="stageShown">
        <option value="">All stages</option>
        <option v-for="st in phoneStages" :key="st.stage" :value="st.stage">{{ st.label }} ({{ st.count }})</option>
      </BaseSelect>
    </div>
    <div class="board" role="group" aria-label="Pipeline stages">
      <section v-for="col in columns" :key="col.stage" class="board-col m-column" :class="{ 'drop-hot': hoverStage === col.stage, 'phone-off': !phoneIsOpen(col.stage), 'desk-off': deskOff(col.stage) }"
        @dragover="overColumn($event, col.stage)" @dragleave="hoverStage = null" @drop.prevent="dropOn(col.stage)">
        <p class="board-group" aria-hidden="true">{{ col.first ? col.group : '\u00a0' }}</p>
        <button type="button" class="phone-head" :aria-expanded="phoneIsOpen(col.stage)" @click="togglePhone(col.stage)"><span>{{ STAGE_LABEL[col.stage] }}</span><span class="phone-count">{{ col.cards.length }}</span></button>
        <h2><span><span class="sr-only">{{ col.group }}: </span>{{ STAGE_LABEL[col.stage] }}</span><span>{{ col.cards.length }}<span v-if="LIMIT[col.stage]" :class="{ 'over-limit': overLimit(col.stage, col.cards.length) }"> / {{ LIMIT[col.stage] }}</span></span></h2>
        <p v-if="overLimit(col.stage, col.cards.length)" class="hint over-note">Over the limit of {{ LIMIT[col.stage] }}. Move some on, or to Nurture.</p>
        <article v-for="d in visibleCards(col.stage, col.cards)" :key="d.dealId" class="deal m-card m-settle-in"
          :class="[{ dragging: dragging?.dealId === d.dealId }, arrivalClass(d)]" :draggable="session.isOwner" tabindex="0"
          @click="openCard(d, $event)" @keydown.enter.self="openCard(d, $event)" @dragstart="startDrag(d, $event)" @dragend="endDrag">
          <router-link draggable="false" :to="{ name: 'organization', params: { id: d.organizationId } }">{{ d.organizationName }}</router-link>
          <span class="row-sub">{{ [d.contactName && d.contactName !== d.organizationName ? d.contactName : d.contactName ? '' : 'No contact', d.source].filter(Boolean).join(' · ') }}</span>
          <span v-if="d.valueEstimate !== null || d.followUpOn" class="row-sub deal-meta">{{ [d.valueEstimate !== null ? formatMoney(d.valueEstimate) : '', d.followUpOn ? formatCalendarShort(d.followUpOn) : ''].filter(Boolean).join(' · ') }}</span>
          <span v-if="nextCall[d.organizationId] && !d.followUpOn" class="row-sub booked-call">Call booked: {{ formatDateTime(nextCall[d.organizationId] ?? null) }}</span>
          <span v-if="d.followUpOn && followUp(d.followUpOn).tone !== 'soon'"><span class="tag" :class="`tag-${followUp(d.followUpOn).tone}`">{{ followUp(d.followUpOn).text }}</span></span>
          <span v-if="d.stage === 'proposal_sent'" class="row-sub">{{ d.proposalSentAt ? `Proposal sent ${formatDate(d.proposalSentAt)}` : 'Proposal not sent yet' }}</span>
          <MoveStage v-if="session.isOwner" :id="d.dealId" :stage="d.stage" :name="d.organizationName" :is-rfp="d.isRfp" @move="(s, r) => move(d, s, r)" />
          <details v-if="session.isOwner && (d.stage === 'in_conversation' || d.stage === 'proposal_sent')" class="card-more">
            <summary>More<span class="sr-only"> for {{ d.organizationName }}</span></summary>
            <div v-if="d.stage === 'in_conversation'" class="project-call">
              <a :href="site.projectCallUrl" target="_blank" rel="noopener" draggable="false">Project details call<span class="sr-only"> (opens in a new tab)</span></a>
              <BaseButton type="button" variant="secondary" @click="copyProjectCall(d.dealId)" icon="link">{{ copied === d.dealId ? 'Link copied' : 'Copy link' }}</BaseButton>
            </div>
            <ProposalSend v-else :deal-id="d.dealId" :organization-name="d.organizationName" hide-state
              :contact-name="d.contactName" :contact-email="d.contactEmail" :proposal-sent-at="d.proposalSentAt" :value="d.valueEstimate" @changed="load" />
          </details>
        </article>
        <BaseButton v-if="col.cards.length > CARDS_SHOWN" type="button" variant="secondary" class="compact show-more" @click="openSide(col.stage)">
          Show {{ col.cards.length - CARDS_SHOWN }} more<span class="sr-only"> in {{ STAGE_LABEL[col.stage] }}</span>
        </BaseButton>
        <p v-if="!col.cards.length" class="empty-note">Nothing here.</p>
      </section>
      <section class="board-col closed-col" :class="{ 'desk-off': deskOff('won') && deskOff('lost') }" aria-label="Closed">
        <p class="board-group" aria-hidden="true">Closed</p>
        <div class="closed-won" :class="{ 'drop-hot': hoverStage === 'won', 'phone-off': !phoneIsOpen('won'), 'desk-off': deskOff('won') }"
          @dragover="overColumn($event, 'won')" @dragleave="hoverStage = null" @drop.prevent="dropOn('won')">
          <button type="button" class="phone-head" :aria-expanded="phoneIsOpen('won')" @click="togglePhone('won')"><span>Won</span><span class="phone-count">{{ closedWon.length }}</span></button>
          <h2><span>Won</span><span>{{ closedWon.length }}</span></h2>
          <article v-for="d in closedWon" :key="d.dealId" class="deal deal-compact m-settle-in"
            :class="[{ dragging: dragging?.dealId === d.dealId }, arrivalClass(d)]" :draggable="session.isOwner" tabindex="0"
            @click="openCard(d, $event)" @keydown.enter.self="openCard(d, $event)" @dragstart="startDrag(d, $event)" @dragend="endDrag">
            <router-link draggable="false" :to="{ name: 'organization', params: { id: d.organizationId } }">{{ d.organizationName }}</router-link>
            <span v-if="d.valueEstimate !== null" class="row-sub">{{ formatMoney(d.valueEstimate) }}</span>
            <router-link v-if="session.isOwner && d.lifecycle === 'lead'" draggable="false" class="button-link"
              :to="{ name: 'organization-invite', params: { leadId: d.organizationId } }" title="Invite to portal: set up this client's portal and email them an invitation"><PortalIcon name="send" />Invite<span class="sr-only"> for {{ d.organizationName }}</span></router-link>
            <MoveStage v-if="session.isOwner" :id="d.dealId" :stage="d.stage" :name="d.organizationName" :is-rfp="d.isRfp" @move="(s, r) => move(d, s, r)" />
          </article>
          <p v-if="!closedWon.length" class="empty-note">Nothing here.</p>
        </div>
        <div class="closed-lost" :class="{ 'drop-hot': hoverStage === 'lost', 'phone-off': !phoneIsOpen('lost'), 'desk-off': deskOff('lost') }"
          @dragover="overLost" @dragleave="hoverStage = null" @drop.prevent="dropLost">
          <button type="button" class="phone-head" :aria-expanded="phoneIsOpen('lost')" @click="togglePhone('lost')"><span>Lost</span><span class="phone-count">{{ closedLost.length }}</span></button>
          <h2><span>Lost</span><span>{{ closedLost.length }}</span></h2>
          <form v-if="lostCard && !lostCard.isRfp" class="lost-reason" @submit.prevent="confirmLost" @keydown.esc="lostCard = null">
            <label for="lost-pick">Why is {{ lostCard.organizationName }} lost?</label>
            <BaseSelect id="lost-pick" v-model="lostPick">
              <option v-for="r in LOST_REASONS" :key="r">{{ r }}</option>
            </BaseSelect>
            <BaseButton type="submit" icon="ban" title="Close this deal as lost and record why">Mark as Lost</BaseButton>
            <BaseButton type="button" variant="secondary" @click="lostCard = null" icon="close">Cancel</BaseButton>
          </form>
          <article v-for="d in closedLost" :key="d.dealId" class="deal deal-compact m-settle-in"
            :class="[{ dragging: dragging?.dealId === d.dealId }, arrivalClass(d)]" :draggable="session.isOwner" tabindex="0"
            @click="openCard(d, $event)" @keydown.enter.self="openCard(d, $event)" @dragstart="startDrag(d, $event)" @dragend="endDrag">
            <router-link draggable="false" :to="{ name: 'organization', params: { id: d.organizationId } }">{{ d.organizationName }}</router-link>
            <span class="row-sub">{{ d.lostReason ?? 'No reason noted' }}{{ d.valueEstimate !== null ? ` · ${formatMoney(d.valueEstimate)}` : '' }}</span>
            <MoveStage v-if="session.isOwner" :id="d.dealId" :stage="d.stage" :name="d.organizationName" :is-rfp="d.isRfp" @move="(s, r) => move(d, s, r)" />
          </article>
          <p v-if="!closedLost.length" class="empty-note">Nothing here. Lost deals show for a few days (change it in Automations).</p>
        </div>
      </section>
    </div>
    <section v-if="rfpCards.length" class="rfp-board" aria-labelledby="rfp-h">
      <h2 id="rfp-h">RFPs</h2>
      <p class="hint">Contacts with the RFP label use their own stages. Drag a card to move it, or use its Move to menu.</p>
      <div class="rfp-cols" role="group" aria-label="RFP stages">
        <section v-for="col in rfpColumns" :key="col.stage" class="board-col" :class="{ 'drop-hot': hoverRfp === col.stage }" :aria-label="STAGE_LABEL[col.stage]"
          @dragover="overRfp($event, col.stage)" @dragleave="hoverRfp = null" @drop.prevent="dropRfp(col.stage)">
          <h3>{{ STAGE_LABEL[col.stage] }} <span>{{ col.cards.length }}</span></h3>
          <form v-if="col.stage === 'lost' && lostCard?.isRfp" class="lost-reason" @submit.prevent="confirmLost" @keydown.esc="lostCard = null">
            <label for="rfp-lost-pick">Why is {{ lostCard.organizationName }} lost?</label>
            <BaseSelect id="rfp-lost-pick" v-model="lostPick">
              <option v-for="r in LOST_REASONS" :key="r">{{ r }}</option>
            </BaseSelect>
            <BaseButton type="submit" icon="ban" title="Close this deal as lost and record why">Mark as Lost</BaseButton>
            <BaseButton type="button" variant="secondary" @click="lostCard = null" icon="close">Cancel</BaseButton>
          </form>
          <article v-for="d in col.cards" :key="d.dealId" class="deal deal-compact" :class="{ dragging: dragging?.dealId === d.dealId }" :draggable="session.isOwner" tabindex="0"
            @click="openCard(d, $event)" @keydown.enter.self="openCard(d, $event)" @dragstart="startDrag(d, $event)" @dragend="endDrag">
            <router-link :to="{ name: 'organization', params: { id: d.organizationId } }">{{ d.organizationName }}</router-link>
            <span class="row-sub">{{ [d.contactName && d.contactName !== d.organizationName ? d.contactName : '', d.source].filter(Boolean).join(' · ') }}</span>
            <span v-if="d.stage === 'lost'" class="row-sub">{{ d.lostReason ?? 'No reason noted' }}</span>
            <span v-if="d.valueEstimate !== null" class="row-sub">{{ formatMoney(d.valueEstimate) }}</span>
            <MoveStage v-if="session.isOwner" :id="`rfp-${d.dealId}`" :stage="d.stage" :name="d.organizationName" is-rfp @move="(s, r) => move(d, s, r)" />
          </article>
          <p v-if="!col.cards.length" class="empty-note">Nothing here.</p>
        </section>
      </div>
    </section>
    <section v-if="sideCol" class="side-list" role="dialog" aria-modal="false" aria-labelledby="side-title" @keydown.esc="sideList = null">
      <h2 id="side-title">{{ STAGE_LABEL[sideCol.stage] }}: all {{ sideCol.cards.length }}</h2>
      <ul>
        <li v-for="d in sideCol.cards" :key="d.dealId">
          <router-link :to="{ name: 'organization', params: { id: d.organizationId } }">{{ d.organizationName }}</router-link>
          <span class="row-sub">{{ [d.contactName, d.source].filter(Boolean).join(' · ') }}</span>
          <MoveStage v-if="session.isOwner" :id="`side-${d.dealId}`" :stage="d.stage" :name="d.organizationName" :is-rfp="d.isRfp" @move="(s, r) => move(d, s, r)" />
        </li>
      </ul>
      <BaseButton type="button" variant="secondary" @click="sideList = null" icon="close" icon-only title="Close">Close</BaseButton>
    </section>
    <aside v-if="detail" class="side-list card-detail" role="dialog" aria-modal="false" aria-labelledby="detail-title" @keydown.esc="detail = null">
      <h2 id="detail-title"><router-link :to="{ name: 'organization', params: { id: detail.organizationId } }" title="Open this contact in Contacts">{{ detail.organizationName }}</router-link></h2>
      <p class="hint">Click the name to open the full contact in Contacts.</p>
      <dl class="detail-list">
        <div v-if="!session.isOwner"><dt>Stage</dt><dd>{{ STAGE_LABEL[detail.stage] }}</dd></div>
        <div v-if="detail.contactName"><dt>Contact</dt><dd>{{ detail.contactName }}</dd></div>
        <div v-if="detail.contactEmail"><dt>Email</dt><dd>{{ detail.contactEmail }}</dd></div>
        <div v-if="detail.source"><dt>Source</dt><dd>{{ detail.source }}</dd></div>
        <div v-if="!session.isOwner && detail.valueEstimate !== null"><dt>Estimated value</dt><dd>{{ formatMoney(detail.valueEstimate) }}</dd></div>
        <div v-if="!session.isOwner && detail.followUpOn"><dt>Follow up</dt><dd>{{ formatCalendarShort(detail.followUpOn) }} ({{ followUp(detail.followUpOn).text }})</dd></div>
        <div v-if="detailCall"><dt>Call booked</dt><dd>{{ formatDateTime(detailCall) }}</dd></div>
        <div v-if="!session.isOwner && detail.nextStep"><dt>Next step</dt><dd>{{ detail.nextStep }}</dd></div>
        <div v-if="detail.stage === 'proposal_sent'"><dt>Proposal</dt><dd>{{ detail.proposalSentAt ? `Sent ${formatDate(detail.proposalSentAt)}` : 'Not sent yet' }}</dd></div>
        <div v-if="detail.stage === 'lost'"><dt>Lost because</dt><dd>{{ detail.lostReason ?? 'No reason noted' }}</dd></div>
        <div v-if="detail.isRfp"><dt>Label</dt><dd>RFP</dd></div>
      </dl>
      <div v-if="session.isOwner" class="detail-edit" role="group" aria-label="Edit this card">
        <MoveStage :id="`detail-${detail.dealId}`" :stage="detail.stage" :name="detail.organizationName" :is-rfp="detail.isRfp" show-label @move="(st, r) => move(detail!, st, r)" />
        <ProposalValue v-if="detail.stage !== 'lost'" :deal-id="detail.dealId" :value="detail.valueEstimate" :url="null" @changed="load" />
        <form class="detail-follow" @submit.prevent="saveDetailFollowUp">
          <label for="detail-follow-on">Follow up on</label>
          <BaseInput id="detail-follow-on" v-model="detailFollowOn" type="date" />
          <label for="detail-next-step">Next step</label>
          <BaseInput id="detail-next-step" v-model="detailNextStep" maxlength="300" />
          <BaseButton type="submit" variant="secondary" :disabled="detailBusy" icon="check">Save follow-up</BaseButton>
        </form>
      </div>
      <div class="row-actions">
        <router-link class="button-link" :to="{ name: 'organization', params: { id: detail.organizationId } }"><PortalIcon name="user" />Open contact</router-link>
        <BaseButton type="button" variant="secondary" @click="detail = null" icon="close" icon-only title="Close">Close</BaseButton>
      </div>
    </aside>
    <div v-if="nurtureCard" class="nurture-pop" role="dialog" aria-modal="false" aria-labelledby="nurture-title" @keydown.esc="nurtureCard = null">
      <h2 id="nurture-title">{{ nurtureCard.organizationName }} is in Nurture</h2>
      <div class="nurture-row">
        <label for="nurture-date">Follow up on</label>
        <BaseInput id="nurture-date" v-model="nurtureDate" type="date" />
        <BaseButton type="button" @click="check.need('nurture-date', !!nurtureDate, 'Choose the follow-up date first.', 'nurture-date') && saveNurtureFollowUp()" icon="plus">Set follow-up</BaseButton>
      </div>
      <p v-if="check.missingFor('nurture-date')" class="problem" role="alert">{{ check.missingFor('nurture-date') }}</p>
      <div class="nurture-row">
        <label for="nurture-reason">Or archive, reason</label>
        <BaseSelect id="nurture-reason" v-model="archiveReason">
          <option v-for="r in LOST_REASONS" :key="r">{{ r }}</option>
        </BaseSelect>
        <BaseButton type="button" variant="secondary" @click="archiveNurture" icon="archive">Archive</BaseButton>
      </div>
      <div class="row-actions">
        <BaseButton v-if="nurtureCard.stage !== 'lost' && nurtureCard.stage !== 'nurture'" type="button" variant="secondary" @click="undoNurture" icon="undo">
          Undo, move back to {{ STAGE_LABEL[nurtureCard.stage] }}
        </BaseButton>
        <BaseButton type="button" variant="secondary" @click="nurtureCard = null" icon="close" icon-only title="Close">Close</BaseButton>
      </div>
    </div>
    <p class="hint board-hint">Drag a card to move it, or click a card to edit its stage, value, follow-up and next step. The Move to menu works on every device.</p>
    <p class="hint phone-hint">Tap a stage to open its cards. Tap a card to change its stage and details.</p>
  </template>
</template>

<style scoped>
.quiet-prompt { border: 1px solid var(--sand-edge); background: var(--sand-bg); border-radius: var(--radius-input); padding: 1rem; margin: 0 0 1rem; }
.quiet-prompt h2 { margin-top: 0; }
.quiet-list { list-style: none; margin: 0.5rem 0; padding: 0; max-height: 18rem; overflow: auto; }
.quiet-list li { display: flex; gap: 0.5rem; align-items: center; min-height: 2.75rem; }
.quiet-list input { width: 1.5rem; height: 1.5rem; min-height: 0; }
.over-limit { color: var(--danger-fg); font-weight: 600; }
.show-more { margin-top: 0.5rem; }
.detail-list { margin: 0 0 1rem; display: grid; gap: 0.5rem; }
.detail-list div { display: grid; gap: 2px; }
.detail-list dt { font-size: var(--text-caption); color: var(--muted); font-weight: 700; }
.detail-list dd { margin: 0; overflow-wrap: anywhere; }
.card-detail h2 a { text-decoration: underline; }
.detail-edit { display: grid; gap: 1rem; margin: 0 0 1rem; padding-top: .75rem; border-top: 1px solid var(--sand-edge); }
.detail-follow { display: grid; gap: .5rem; }
.side-list { position: fixed; inset: 0 0 0 auto; width: min(26rem, 100%); background: #fff; border-left: 1px solid var(--sand-edge); padding: 1rem; overflow: auto; z-index: 20; }
.side-list ul { list-style: none; margin: 0 0 1rem; padding: 0; }
.side-list li { display: flex; flex-direction: column; gap: 2px; padding: 0.5rem 0; border-bottom: 1px solid var(--sand-edge); }
.phone-head, .phone-hint { display: none; }
.stage-pick { display: flex; gap: .5rem; align-items: center; margin: 0 0 1rem; }
.stage-pick label { font-weight: 700; }
.stage-pick select { width: auto; min-width: 14rem; margin: 0; }
@media (min-width: 48rem) { .desk-off { display: none; } }
@media (max-width: 47.99rem) {
  .stage-pick { display: none; }
  /* One stage at a time would hide the shape of the pipeline, so every stage is a folding row with its count. */
  .board { display: block; overflow: visible; min-height: 0 !important; padding: 0; margin: 0; }
  .board-col { min-height: 0 !important; margin: 0 0 .5rem; padding: 4px 12px; }
  .board-col h2 { display: none; }
  .phone-head { display: flex; width: 100%; justify-content: space-between; align-items: center; gap: .5rem; min-height: 48px; margin: 0; padding: 0; background: none; border: 0; color: var(--navy); font-size: var(--text-body); font-weight: 700; text-align: left; }
  .phone-head:hover:not(:disabled) { background: none; }
  .phone-head::after { content: ''; width: .6rem; height: .6rem; border-right: 2px solid currentColor; border-bottom: 2px solid currentColor; transform: rotate(45deg); margin: 0 .25rem 0 .5rem; transition: transform .18s ease-out; }
  .phone-head[aria-expanded='true']::after { transform: rotate(-135deg); }
  .phone-head > span:first-child { flex: 1; }
  .phone-count { color: var(--muted); font-weight: 400; }
  .phone-off > :not(.phone-head) { display: none; }
  .closed-col { padding: 0; border: 0; background: none; }
  .closed-col > div { background: var(--white); border: 1px solid var(--line); border-radius: var(--radius-panel); padding: 4px 12px; margin: 0 0 .5rem; }
  .closed-lost { margin-top: 0; padding-top: 0; }
  .board-group { display: none; }
  .board-hint { display: none; }
  .phone-hint { display: block; }
}

.rfp-board { margin-top: var(--space-6, 2rem); }
.rfp-cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: var(--space-3, 1rem); align-items: start; }
.rfp-cols .drop-hot { outline: 2px dashed var(--accent); outline-offset: 2px; }
.rfp-cols h3 { display: flex; justify-content: space-between; }
</style>
