<script setup lang="ts">
// For a problem only we can fix: one button sends the details to support, with an optional note. The client does not
// need an email app. If sending fails too, the same details open in their email app as a last resort.
// All wording is in copy/problems.ts.
import { ref } from 'vue';
import { clientApi } from '../lib/clientApi';
import { reportDetails, supportMailto } from '../lib/problems';
import { SUPPORT } from '../copy/problems';
import BaseButton from '../ui/BaseButton.vue';
import BaseTextarea from '../ui/BaseTextarea.vue';

const props = defineProps<{ text?: string }>();
const state = ref<'idle' | 'writing' | 'sending' | 'sent' | 'failed'>('idle');
const note = ref('');

async function send() {
  state.value = 'sending';
  try {
    await clientApi.sendProblemReport({ ...reportDetails(props.text ?? ''), note: note.value.trim() });
    state.value = 'sent';
  } catch {
    state.value = 'failed';
  }
}
</script>

<template>
  <span class="support-line">
    <template v-if="state === 'sent'">
      <span role="status">{{ SUPPORT.sent }}</span>
    </template>
    <template v-else>
      {{ SUPPORT.intro }}
      <template v-if="state === 'idle'">
        {{ SUPPORT.prompt }}
        <BaseButton type="button" variant="secondary" icon="flag" @click="state = 'writing'">{{ SUPPORT.openButton }}</BaseButton>
      </template>
      <template v-else>
        <span class="hint">{{ SUPPORT.noteHint }}</span>
        <BaseTextarea v-model="note" :rows="3" :maxlength="1000" :disabled="state === 'sending'" :aria-label="SUPPORT.noteLabel" />
        <BaseButton type="button" icon="send" :disabled="state === 'sending'" @click="send">{{ state === 'sending' ? SUPPORT.sending : SUPPORT.sendButton }}</BaseButton>
      </template>
      <span v-if="state === 'failed'" role="alert" class="hint">
        {{ SUPPORT.failedBefore }}
        <a :href="supportMailto(props.text)">{{ SUPPORT.failedLink }}</a>
        {{ SUPPORT.failedAfter() }}
      </span>
    </template>
  </span>
</template>
