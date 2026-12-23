<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
import BaseInput from '../ui/BaseInput.vue';
import BaseButton from '../ui/BaseButton.vue';
// Quick edit from the Contacts list: correct a record's stage, follow-up and
// next step without opening it. The list rows do not carry the deal, so the
// record is read when the panel opens. Category follows the stage (for a lead);
// lead, client and past client change through Invite, Archive and Restore.
import { onMounted, ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import type { CrmRecord, CrmStage } from '../contract';
import { BOARD_GROUPS, CATEGORY_LABEL, STAGE_LABEL } from '../lib/crm';
import { useFormCheck } from '../lib/formCheck';
import StageButtons from './StageButtons.vue';

const props = defineProps<{ organizationId: string; name: string }>();
const emit = defineEmits<{ changed: []; close: [] }>();
const check = useFormCheck();

const record = ref<CrmRecord | null>(null);
const problem = ref('');
const saved = ref('');
const busy = ref(false);
const followOn = ref('');
const nextStep = ref('');
const deal = () => record.value?.deals.find((d) => d.stage !== 'lost') ?? record.value?.deals[0] ?? null;
const fid = `qe-${props.organizationId}`;

async function load() {
  try {
    record.value = await adminApi.crmRecord(props.organizationId);
    followOn.value = deal()?.followUpOn ?? '';
    nextStep.value = deal()?.nextStep ?? '';
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load this record. Please try again.';
  }
}
onMounted(load);

async function run(fn: () => Promise<unknown>, text: string) {
  busy.value = true;
  problem.value = '';
  saved.value = '';
  try {
    await fn();
    await load();
    saved.value = text;
    emit('changed');
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.saveFailed;
  } finally {
    busy.value = false;
  }
}
const move = (stage: CrmStage, lostReason?: string) =>
  run(() => adminApi.crmMoveStage(deal()!.id, stage, lostReason), `Moved to ${STAGE_LABEL[stage]}.`);
const saveFollow = () =>
  run(() => adminApi.crmSetFollowUp(deal()!.id, followOn.value || null, nextStep.value.trim()), 'Follow-up saved.');
const groupOf = (s: CrmStage) => BOARD_GROUPS.find((g) => g.stages.includes(s));
</script>

<template>
  <div class="quick-edit" role="group" :aria-label="`Edit ${name}`">
    <p v-if="!record && !problem" role="status">Loading…</p>
    <template v-if="record">
      <p v-if="!deal()" class="hint">
        {{ name }} has no deal, so there is no stage or follow-up to set here.
        <router-link :to="{ name: 'organization', params: { id: organizationId } }">Open the record</router-link> to see it in full.
      </p>
      <template v-else>
        <div class="qe-grid">
          <div class="qe-stage">
            <p class="qe-now">
              Now: <strong>{{ STAGE_LABEL[deal()!.stage] }}</strong>
              <template v-if="record.organization.lifecycle === 'lead' && groupOf(deal()!.stage)">
                (category {{ CATEGORY_LABEL[groupOf(deal()!.stage)!.category] }})
              </template>
            </p>
            <StageButtons :id="deal()!.id" :stage="deal()!.stage" :name="name" :disabled="busy" @move="move" />
            <p class="hint">Click a stage to move there. For a lead, the category follows: the label before each group (Lead, Opportunity, Client, Later) is the category it gives.</p>
          </div>
          <form novalidate class="qe-follow" @submit.prevent="check.need('follow', !!followOn || !!nextStep.trim(), 'Choose a date or type the next step.', `${fid}-on`) && saveFollow()">
            <div><label :for="`${fid}-on`">Follow up on</label><BaseInput :id="`${fid}-on`" v-model="followOn" type="date" /></div>
            <div><label :for="`${fid}-ns`">Next step</label><BaseInput :id="`${fid}-ns`" v-model="nextStep" maxlength="300" /></div>
            <div class="row-actions"><BaseButton type="submit" variant="secondary" :disabled="busy" icon="check">Save follow-up</BaseButton></div>
            <p v-if="check.missingFor('follow')" class="problem" role="alert">{{ check.missingFor('follow') }}</p>
          </form>
        </div>
      </template>
    </template>
    <p v-if="saved" class="ok" role="status">{{ saved }}</p>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p class="row-actions qe-close">
      <router-link :to="{ name: 'organization', params: { id: organizationId } }">Open the full record</router-link>
      <BaseButton type="button" variant="link" @click="emit('close')" icon="close" icon-only :title="`Close editing ${name}`">Close<span class="sr-only"> editing {{ name }}</span></BaseButton>
    </p>
  </div>
</template>

<style scoped>
.quick-edit { padding: 16px 18px; background: var(--ground); border: 1px solid var(--line); border-radius: var(--radius-panel); }
.qe-grid { display: grid; gap: 1rem 2rem; grid-template-columns: 1fr; }
@media (min-width: 56rem) { .qe-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }
.qe-now { margin: 0 0 .5rem; }
.qe-follow { display: grid; gap: .5rem; }
.qe-follow label { margin: 0; }
.qe-close { margin: .75rem 0 0; display: flex; gap: 1.25rem; align-items: center; }
.qe-close button { margin: 0; }
.hint { color: var(--muted); font-size: var(--text-caption); }
</style>
