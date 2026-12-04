<script setup lang="ts">
// One upload button for one requested document (a "Still needed" item).
// The file is checked by the API; when it is Ready, the item shows Received.
import { ref } from 'vue';
import { ApiError } from '../lib/api';
import { clientFiles } from '../lib/filesApi';

const props = defineProps<{ itemId: string; label: string }>();
const emit = defineEmits<{ uploaded: [] }>();

const busy = ref(false);
const progress = ref(0);
const problem = ref('');

const REASONS: Record<string, string> = {
  file_type_not_accepted: 'That file type is not accepted. Use PDF, Word, Excel, PowerPoint, PNG, JPG, text, CSV, MP4 or MP3.',
  file_rejected: 'The file did not match its name or size, so it was not saved. Please try again.',
  storage_unavailable: 'File storage is not available just now. Please try again later.',
  storage_local_only: 'File uploads do not work on a local copy of the portal. Please upload on the UAT portal instead.',
};

async function chosen(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  busy.value = true;
  problem.value = '';
  progress.value = 0;
  try {
    await clientFiles.upload(file, { itemId: props.itemId }, (p) => (progress.value = p));
    emit('uploaded');
  } catch (e) {
    problem.value =
      (e instanceof ApiError && REASONS[e.code]) || 'The upload did not finish. Nothing was saved; please try again.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <span class="item-upload">
    <label class="button-link secondary" :class="{ disabled: busy }">
      <span>{{ busy ? 'Uploading…' : 'Upload' }}<span class="sr-only"> {{ label }}</span></span>
      <input class="sr-only" type="file" :disabled="busy" @change="chosen" />
    </label>
    <progress v-if="busy" :value="progress" max="1" :aria-label="`Uploading ${label}`" />
    <span v-if="problem" role="alert" class="problem">{{ problem }}</span>
  </span>
</template>
