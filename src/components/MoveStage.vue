<script setup lang="ts">
import BaseInput from '../ui/BaseInput.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseButton from '../ui/BaseButton.vue';
// "Move to" for one deal. Picking Lost asks for a reason first (Not a fit, No
// reply, and so on); every other stage moves straight away.
import { ref } from 'vue';
import type { CrmStage } from '../contract';
import { LOST_REASONS, MOVE_STAGES, RFP_STAGES, STAGE_LABEL } from '../lib/crm';
import { computed } from 'vue';
const stages = computed(() => {
  const list = props.isRfp ? RFP_STAGES : MOVE_STAGES;
  return list.includes(props.stage) ? list : [props.stage, ...list];
});

const props = defineProps<{ id: string; stage: CrmStage; name: string; disabled?: boolean; showLabel?: boolean; isRfp?: boolean }>();
const emit = defineEmits<{ move: [stage: CrmStage, lostReason?: string] }>();

const asking = ref(false);
const reason = ref<string>(LOST_REASONS[0]);
const other = ref('');

function pick(e: Event) {
  const select = e.target as HTMLSelectElement;
  const next = select.value as CrmStage;
  if (next === 'lost') {
    asking.value = true;
    select.value = props.stage; // stays put until a reason is saved
    return;
  }
  asking.value = false;
  emit('move', next);
}
function saveLost() {
  const text = reason.value === 'Other' ? other.value.trim() : reason.value;
  if (!text) return;
  asking.value = false;
  emit('move', 'lost', text);
}
</script>

<template>
  <div class="move-stage">
    <label :class="{ 'sr-only': !showLabel }" :for="`mv-${id}`">{{ showLabel ? 'Move to' : `Move ${name} to` }}</label>
    <BaseSelect :id="`mv-${id}`" :value="stage" :disabled="disabled" @change="pick">
      <option v-for="s in stages" :key="s" :value="s">{{ STAGE_LABEL[s] }}</option>
    </BaseSelect>
    <form v-if="asking" class="lost-reason" @submit.prevent="saveLost">
      <label :for="`lr-${id}`">Why is it lost?</label>
      <BaseSelect :id="`lr-${id}`" v-model="reason">
        <option v-for="r in LOST_REASONS" :key="r">{{ r }}</option>
        <option>Other</option>
      </BaseSelect>
      <template v-if="reason === 'Other'">
        <label :for="`lro-${id}`">Reason</label>
        <BaseInput :id="`lro-${id}`" v-model="other" maxlength="500" required />
      </template>
      <div class="row-actions">
        <BaseButton type="submit" :disabled="disabled" icon="ban" title="Close this deal as lost and record why">Mark as Lost</BaseButton>
        <BaseButton type="button" variant="secondary" @click="asking = false" icon="close">Cancel</BaseButton>
      </div>
    </form>
  </div>
</template>
