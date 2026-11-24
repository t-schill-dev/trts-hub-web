<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { CrmBoardCard, CrmStage } from '../../contract';
import { BOARD_STAGES, OTHER_STAGES, STAGE_LABEL, followUp } from '../../lib/crm';
import { useSession } from '../../stores/session';
import AddLeadForm from '../../components/AddLeadForm.vue';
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
const columns = computed(() =>
  [...BOARD_STAGES, ...OTHER_STAGES].map((stage) => ({
    stage,
    cards: cards.value.filter((c) => c.stage === stage && (!source.value || c.source === source.value)),
  })),
);

async function move(card: CrmBoardCard, stage: CrmStage) {
  problem.value = '';
  try {
    await adminApi.crmMoveStage(card.dealId, stage);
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
      <p class="lead-line">Every lead and where it stands. Each move is logged on the record.</p>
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
    <div class="board" role="list" aria-label="Pipeline stages">
      <section v-for="col in columns" :key="col.stage" class="board-col" :class="{ won: col.stage === 'won' }" role="listitem">
        <h2><span>{{ STAGE_LABEL[col.stage] }}</span><span>{{ col.cards.length }}</span></h2>
        <article v-for="d in col.cards" :key="d.dealId" class="deal">
          <router-link :to="{ name: 'admin-contact', params: { id: d.organizationId } }">{{ d.organizationName }}</router-link>
          <span class="row-sub">{{ d.contactName ?? 'No contact' }}{{ d.source ? ` · ${d.source}` : '' }}</span>
          <span><span class="tag" :class="`tag-${followUp(d.followUpOn).tone === 'none' ? 'soon' : followUp(d.followUpOn).tone}`">{{ followUp(d.followUpOn).text }}</span></span>
          <router-link v-if="session.isOwner && d.lifecycle === 'lead' && d.stage === 'won'" class="button-link"
            :to="{ name: 'admin-invite', params: { leadId: d.organizationId } }">Invite to portal</router-link>
          <template v-if="session.isOwner">
            <label class="sr-only" :for="`mv-${d.dealId}`">Move {{ d.organizationName }} to</label>
            <select :id="`mv-${d.dealId}`" :value="d.stage" @change="move(d, ($event.target as HTMLSelectElement).value as CrmStage)">
              <option v-for="s in [...BOARD_STAGES, ...OTHER_STAGES, 'lost' as CrmStage]" :key="s" :value="s">{{ STAGE_LABEL[s] }}</option>
            </select>
          </template>
        </article>
        <p v-if="!col.cards.length" class="empty-note">Nothing here.</p>
      </section>
    </div>
    <p class="hint">Drag is never required: every card has a Move to menu.</p>
  </template>
</template>
