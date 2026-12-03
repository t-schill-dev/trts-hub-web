<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { CrmBoardCard, CrmStage } from '../../contract';
import { BOARD_GROUPS, STAGE_LABEL, followUp } from '../../lib/crm';
import { useSession } from '../../stores/session';
import AddLeadForm from '../../components/AddLeadForm.vue';
import MoveStage from '../../components/MoveStage.vue';
import '../../preview/preview.css';

const session = useSession();
const cards = ref<CrmBoardCard[]>([]);
const loading = ref(true);
const problem = ref('');
const source = ref('');
const adding = ref(false);

async function load() {
  try {
    cards.value = await adminApi.crmBoard();
    problem.value = '';
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load the pipeline. Please reload.';
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const sources = computed(() => [...new Set(cards.value.map((c) => c.source).filter((s): s is string => !!s))]);
// Nurture shows only leads with a follow-up date in the next 30 days (or overdue), unless "Show all" is on.
const showAllNurture = ref(false);
const NURTURE_WINDOW_DAYS = 30;
function nurtureRelevant(c: CrmBoardCard): boolean {
  if (!c.followUpOn) return false;
  const limit = new Date();
  limit.setDate(limit.getDate() + NURTURE_WINDOW_DAYS);
  return c.followUpOn <= limit.toISOString().slice(0, 10);
}
const nurtureHidden = computed(() =>
  showAllNurture.value ? 0 : cards.value.filter((c) => c.stage === 'nurture' && !nurtureRelevant(c)).length);
const columns = computed(() =>
  BOARD_GROUPS.flatMap((g) => g.stages.map((stage) => ({
    stage,
    group: g.label,
    first: g.stages[0] === stage,
    cards: cards.value.filter((c) =>
      c.stage === stage
      && (!source.value || c.source === source.value)
      && (stage !== 'nurture' || showAllNurture.value || nurtureRelevant(c))),
  }))),
);

async function move(card: CrmBoardCard, stage: CrmStage, lostReason?: string) {
  problem.value = '';
  try {
    await adminApi.crmMoveStage(card.dealId, stage, lostReason);
    await load();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not move that card. Please try again.';
  }
}
async function added() {
  adding.value = false;
  await load();
}
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Pipeline</h1>
      <p class="lead-line">Lead, then Opportunity, then Client. Each move is logged on the record.</p>
    </div>
    <div v-if="session.isOwner" class="head-actions">
      <button type="button" @click="adding = !adding">{{ adding ? 'Close' : 'Add lead' }}</button>
    </div>
  </div>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  <AddLeadForm v-if="adding" @saved="added" @cancel="adding = false" />

  <p v-if="loading" role="status">Loading the pipeline…</p>
  <template v-else>
    <div v-if="sources.length" class="filter-bar single">
      <div>
        <label for="src">Source</label>
        <select id="src" v-model="source">
          <option value="">All sources</option>
          <option v-for="s in sources" :key="s">{{ s }}</option>
        </select>
      </div>
    </div>
    <p v-if="!cards.length" class="note">No leads yet. {{ session.isOwner ? 'Use Add lead to start.' : 'Leads the owner adds show here.' }}</p>
    <p v-if="nurtureHidden || showAllNurture" class="note">
      <button type="button" class="secondary" :aria-pressed="showAllNurture" @click="showAllNurture = !showAllNurture">
        {{ showAllNurture ? 'Show only relevant nurture leads' : `Show all nurture leads (${nurtureHidden} hidden)` }}
      </button>
    </p>
    <div class="board" role="group" aria-label="Pipeline stages">
      <section v-for="col in columns" :key="col.stage" class="board-col" :class="{ won: col.stage === 'won' }">
        <p class="board-group" aria-hidden="true">{{ col.first ? col.group : '\u00a0' }}</p>
        <h2><span><span class="sr-only">{{ col.group }}: </span>{{ STAGE_LABEL[col.stage] }}</span><span>{{ col.cards.length }}</span></h2>
        <article v-for="d in col.cards" :key="d.dealId" class="deal">
          <router-link :to="{ name: 'admin-contact', params: { id: d.organizationId } }">{{ d.organizationName }}</router-link>
          <span class="row-sub">{{ d.contactName ?? 'No contact' }}{{ d.source ? ` · ${d.source}` : '' }}</span>
          <span><span class="tag" :class="`tag-${followUp(d.followUpOn).tone === 'none' ? 'soon' : followUp(d.followUpOn).tone}`">{{ followUp(d.followUpOn).text }}</span></span>
          <router-link v-if="session.isOwner && d.lifecycle === 'lead' && d.stage === 'won'" class="button-link"
            :to="{ name: 'admin-invite', params: { leadId: d.organizationId } }">Invite to portal</router-link>
          <MoveStage v-if="session.isOwner" :id="d.dealId" :stage="d.stage" :name="d.organizationName" @move="(s, r) => move(d, s, r)" />
        </article>
        <p v-if="!col.cards.length" class="empty-note">Nothing here.</p>
      </section>
    </div>
    <p class="hint">Drag is never required: every card has a Move to menu.</p>
  </template>
</template>
