<script setup lang="ts">
// The proposal's value and a link to the file (Drive). The value stays on the deal when it is
// Won, so it becomes the client's contract value and feeds revenue. Owner only.
import { ref, watch } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';

const props = defineProps<{ dealId: string; value: number | null; url: string | null }>();
const emit = defineEmits<{ changed: [] }>();
const amount = ref(props.value === null ? '' : String(props.value));
const link = ref(props.url ?? '');
const busy = ref(false);
const problem = ref('');
const saved = ref(false);
watch(() => [props.value, props.url], () => {
  amount.value = props.value === null ? '' : String(props.value);
  link.value = props.url ?? '';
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
    await adminApi.crmSetProposal(props.dealId, n, link.value.trim() || null);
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
  <form class="proposal-value two-col" @submit.prevent="save">
    <div>
      <label :for="`pv-${dealId}`">Proposal value ($)</label>
      <input :id="`pv-${dealId}`" v-model="amount" inputmode="decimal" autocomplete="off" />
    </div>
    <div>
      <label :for="`pu-${dealId}`">Link to the proposal (optional)</label>
      <input :id="`pu-${dealId}`" v-model="link" type="url" placeholder="https://drive.google.com/…" />
    </div>
    <div>
      <button type="submit" class="secondary" :disabled="busy">Save proposal value</button>
      <a v-if="url" :href="url" target="_blank" rel="noopener">Open the proposal<span class="sr-only"> (opens in a new tab)</span></a>
      <span v-if="saved" class="row-sub" role="status">Saved.</span>
    </div>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  </form>
</template>
