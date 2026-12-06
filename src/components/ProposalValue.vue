<script setup lang="ts">
import BaseInput from '../ui/BaseInput.vue';
import BaseButton from '../ui/BaseButton.vue';
// The proposal's value. The value stays on the deal when it is Won, so it becomes the client's
// contract value and feeds revenue. Owner only. The proposal itself is sent by email, so there
// is no link field; a link saved earlier is passed back unchanged so it is never wiped.
import { ref, watch } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';

const props = defineProps<{ dealId: string; value: number | null; url: string | null }>();
const emit = defineEmits<{ changed: [] }>();
const amount = ref(props.value === null ? '' : String(props.value));
const busy = ref(false);
const problem = ref('');
const saved = ref(false);
watch(() => props.value, () => {
  amount.value = props.value === null ? '' : String(props.value);
});

async function save() {
  busy.value = true;
  problem.value = '';
  saved.value = false;
  try {
    const n = amount.value.trim() === '' ? null : Number(amount.value.replace(/[$,\s]/g, ''));
    if (n !== null && !Number.isFinite(n)) {
      problem.value = 'Type the value as a number, for example 4200.';
      return;
    }
    await adminApi.crmSetProposal(props.dealId, n, props.url ?? null);
    saved.value = true;
    emit('changed');
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not save that. Please try again.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <form class="proposal-value" @submit.prevent="save">
    <label :for="`pv-${dealId}`">Proposal value ($)</label>
    <div class="pv-row">
      <BaseInput :id="`pv-${dealId}`" v-model="amount" inputmode="decimal" autocomplete="off" />
      <BaseButton type="submit" variant="secondary" :disabled="busy" icon="check">Save proposal value</BaseButton>
      <span v-if="saved" class="row-sub" role="status">Saved.</span>
    </div>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  </form>
</template>

<style scoped>
/* The amount and its Save button sit on one line, the button level with the box. */
.pv-row { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem .75rem; }
.pv-row input { width: 12rem; max-width: 100%; margin: 0; }
.pv-row button { margin: 0; }
</style>
