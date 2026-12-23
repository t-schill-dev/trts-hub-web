<script setup lang="ts">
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

const REASONS: Record<string, string> = {
  file_type_not_accepted: 'That file type is not accepted. Use PDF, Word, Excel, PowerPoint, PNG, JPG, text, CSV, MP4 or MP3.',
  file_rejected: 'The file did not match its name or size, so it was not saved. Please try again.',
  storage_unavailable: 'File storage is not available just now. Please try again later.',
  upload_file_unreadable: 'This phone could not read the file, so nothing was sent. If it is in iCloud, save it to the phone first, then try again.',
  upload_start_failed: 'The upload could not start, so nothing was sent. Please try again.',
  upload_check_failed: 'The file was sent, but the last check did not finish, so it was not saved. Please try again.',
  upload_refused: 'The file storage did not accept the upload, so nothing was saved. Please try again.',
  upload_connection_lost: 'The connection dropped while the file was sending, so nothing was saved. Please try again.',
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
    await clientFiles.upload(file, props.itemId ? { itemId: props.itemId } : {}, (p) => (progress.value = p));
    emit('uploaded');
  } catch (e) {
    const r = describe(e, 'The upload did not finish. Nothing was saved; please try again.', REASONS);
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
