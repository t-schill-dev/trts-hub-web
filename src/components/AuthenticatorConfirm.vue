<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
import BaseInput from '../ui/BaseInput.vue';
import BaseButton from '../ui/BaseButton.vue';
// Sensitive actions (remove a person, change the approver, change the people
// limit) ask for the authenticator code again. The API checks it.
import { onMounted, ref } from 'vue';

const props = defineProps<{ action: string; busy?: boolean; problem?: string; submitLabel?: string; submitVariant?: 'primary' | 'danger' }>();
const emit = defineEmits<{ confirm: [code: string]; cancel: [] }>();
const code = ref('');
const input = ref<HTMLInputElement | null>(null);
const id = `totp-${Math.random().toString(36).slice(2, 8)}`;
const missing = ref('');
function submit() {
  missing.value = '';
  if (!/^\d{6}$/.test(code.value.trim())) {
    missing.value = PROBLEMS.typeThe6DigitCode;
    input.value?.focus();
    return;
  }
  emit('confirm', code.value.trim());
}
onMounted(() => {
  input.value?.focus();
  input.value?.scrollIntoView?.({ block: 'center' });
});
</script>

<template>
  <form class="confirm" novalidate @submit.prevent="submit">
    <p><strong>{{ props.action }}</strong></p>
    <label :for="id">Authenticator code (6 digits)</label>
    <BaseInput :id="id" ref="input" v-model="code" inputmode="numeric" autocomplete="one-time-code"
      maxlength="6" pattern="[0-9]{6}" required />
    <p v-if="missing" class="problem" role="alert">{{ missing }}</p>
    <p v-else-if="props.problem" class="problem" role="alert">{{ props.problem }}</p>
    <div class="row-actions">
      <BaseButton type="submit" :variant="props.submitVariant ?? 'primary'" :disabled="props.busy" icon="check">{{ props.submitLabel ?? 'Check code' }}</BaseButton>
      <BaseButton type="button" variant="secondary" @click="emit('cancel')" icon="close">Cancel</BaseButton>
    </div>
  </form>
</template>
