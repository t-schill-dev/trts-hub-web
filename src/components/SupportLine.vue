<script setup lang="ts">
// For a problem only we can fix: one button sends the details to support, with an optional note. The client does not
// need an email app. If sending fails too, the same details open in their email app as a last resort.
import { ref } from 'vue';
import { site } from '../config/site';
import { clientApi } from '../lib/clientApi';
import { reportDetails, supportMailto } from '../lib/problems';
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
      <span role="status">Thank you. We got your report and will look into it. If you gave a note, we will reply to your email.</span>
    </template>
    <template v-else>
      We noticed an error on our side and we’ll look into it!
      <template v-if="state === 'idle'">
        Press the button to send us the details.
        <BaseButton type="button" variant="secondary" icon="flag" @click="state = 'writing'">Report problem</BaseButton>
      </template>
      <template v-else>
        <span class="hint">Optional: tell us what you were doing. We send the details of the problem with it, and your name and email so we can reply.</span>
        <BaseTextarea v-model="note" :rows="3" :maxlength="1000" :disabled="state === 'sending'" aria-label="What you were doing (optional)" />
        <BaseButton type="button" icon="send" :disabled="state === 'sending'" @click="send">{{ state === 'sending' ? 'Sending…' : 'Send report' }}</BaseButton>
      </template>
      <span v-if="state === 'failed'" role="alert" class="hint">
        The report did not send. You can
        <a :href="supportMailto(props.text)">send it from your email app</a>
        or write to {{ site.supportEmail }}.
      </span>
    </template>
  </span>
</template>
