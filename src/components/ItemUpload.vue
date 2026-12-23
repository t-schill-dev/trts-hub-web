<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
import ProblemNote from './ProblemNote.vue';
import { describe } from '../lib/problems';
import PortalIcon from './PortalIcon.vue';
import BaseProgress from '../ui/BaseProgress.vue';
// One upload button for one requested document (a "Still needed" item).
// The file is checked by the API; when it is Ready, the item shows Received.
import { ref } from 'vue';
import { clientFiles } from '../lib/filesApi';

const props = defineProps<{ itemId?: string; label: string }>();
const emit = defineEmits<{ uploaded: [] }>();

const busy = ref(false);
const progress = ref(0);
const problem = ref('');
const helpNote = ref(false);

async function chosen(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  busy.value = true;
  problem.value = '';
  progress.value = 0;
  try {
    await clientFiles.upload(file, props.itemId ? { itemId: props.itemId } : {}, (p) => (progress.value = p));
    emit('uploaded');
  } catch (e) {
    const r = describe(e, PROBLEMS.uploadFailedSimple, PROBLEMS.uploadItem);
    problem.value = r.text;
    helpNote.value = r.help;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <span class="item-upload">
    <label class="button-link secondary" :class="{ disabled: busy }">
      <PortalIcon name="upload" /><span>{{ busy ? 'Uploading…' : 'Upload' }}<span class="sr-only"> {{ label }}</span></span>
      <input class="sr-only" type="file" :disabled="busy" @change="chosen" />
    </label>
    <BaseProgress v-if="busy" :value="progress" :label="`Uploading ${label}`" />
    <ProblemNote :text="problem" :help="helpNote" />
  </span>
</template>
