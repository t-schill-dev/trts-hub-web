<script setup lang="ts">
// Sensitive actions (remove a person, change the approver, change the people
// limit) ask for the authenticator code again. The API checks it.
import { onMounted, ref } from 'vue';

const props = defineProps<{ action: string; busy?: boolean; problem?: string }>();
const emit = defineEmits<{ confirm: [code: string]; cancel: [] }>();
const code = ref('');
const input = ref<HTMLInputElement | null>(null);
const id = `totp-${Math.random().toString(36).slice(2, 8)}`;
onMounted(() => input.value?.focus());
</script>

<template>
  <form class="confirm" novalidate @submit.prevent="emit('confirm', code.trim())">
    <p><strong>{{ props.action }}</strong></p>
    <label :for="id">Authenticator code (6 digits)</label>
    <input :id="id" ref="input" v-model="code" inputmode="numeric" autocomplete="one-time-code"
      maxlength="6" pattern="[0-9]{6}" required />
    <p v-if="props.problem" class="problem" role="alert">{{ props.problem }}</p>
    <div class="row-actions">
      <button type="submit" :disabled="props.busy || code.trim().length !== 6">Confirm</button>
      <button type="button" class="secondary" @click="emit('cancel')">Cancel</button>
    </div>
  </form>
</template>
