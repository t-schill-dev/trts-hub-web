<script setup lang="ts">
// Files for one client: three folders, upload, download. The same panel serves
// the client (Files page) and the owner (client page). The owner adds to
// "From owner" and "Signed documents"; clients add to "From you" only, and
// Signed documents are read-only for them.
import { computed, onMounted, ref } from 'vue';
import { ApiError } from '../lib/api';
import { formatDate } from '../lib/format';
import type { FileRecord, FilesApi } from '../lib/filesApi';

type Folder = FileRecord['folder'];

const props = defineProps<{
  files: FilesApi;
  mode: 'client' | 'owner' | 'assistant';
  ownerName: string;
}>();

const ACCEPTED = 'PDF, Word, Excel, PowerPoint, PNG, JPG, text, CSV, MP4 or MP3';
const LIMIT = '1 GB';

const list = ref<FileRecord[]>([]);
const ready = ref(false);
const problem = ref('');
const note = ref('');
const progress = ref<number | null>(null);
const uploading = ref(false);
const target = ref<'from_owner' | 'proposal' | 'signed' | 'signed_agreement'>('from_owner');

const folders = computed<{ id: Folder; title: string; hint: string }[]>(() => {
  const mine = props.mode === 'client';
  return [
    { id: 'from_client', title: mine ? 'From you' : 'From the client', hint: mine ? 'Files you have sent us.' : 'Files the client uploaded.' },
    { id: 'from_owner', title: `From ${props.ownerName}`, hint: `Files ${props.ownerName} shared with you.`.replace('with you', mine ? 'with you' : 'with the client') },
    { id: 'signed', title: 'Signed documents', hint: 'Signed copies. They cannot be changed or removed by you.' },
  ];
});
const inFolder = (f: Folder) => list.value.filter((x) => x.folder === f);
const canAdd = computed(() => props.mode !== 'assistant');
const canRemove = computed(() => props.mode === 'owner');

const REASONS: Record<string, string> = {
  file_type_not_accepted: `That file type is not accepted. Accepted: ${ACCEPTED}.`,
  file_rejected: 'The file that arrived did not match its name or size, so it was not saved. Please try again.',
  upload_missing: 'The file did not finish uploading. Please try again.',
  upload_failed: 'The upload did not finish. Check your connection and try again; nothing was saved.',
  storage_unavailable: 'File storage is not available just now. Please try again later.',
  invalid_input: `Choose a file up to ${LIMIT}.`,
};

function size(n: number) {
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1)} GB`;
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}

async function refresh() {
  try {
    list.value = await props.files.list();
  } catch {
    problem.value = 'The file list did not load. Please refresh the page.';
  }
  ready.value = true;
}

async function chosen(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  problem.value = '';
  note.value = '';
  uploading.value = true;
  progress.value = 0;
  try {
    await props.files.upload(
      file,
      props.mode === 'client'
        ? {}
        : target.value === 'proposal' || target.value === 'signed_agreement'
          ? { purpose: target.value }
          : { folder: target.value },
      (p) => (progress.value = p),
    );
    note.value = `${file.name} was added.`;
    await refresh();
  } catch (e) {
    problem.value = e instanceof ApiError ? (REASONS[e.code] ?? REASONS.upload_failed!) : REASONS.upload_failed!;
  } finally {
    uploading.value = false;
    progress.value = null;
  }
}

async function open(f: FileRecord) {
  problem.value = '';
  try {
    window.location.assign(await props.files.downloadUrl(f.id));
  } catch {
    problem.value = 'That file did not open. Please try again.';
  }
}

async function remove(f: FileRecord) {
  if (!props.files.remove) return;
  if (!window.confirm(`Remove ${f.name}? This cannot be undone.`)) return;
  problem.value = '';
  try {
    await props.files.remove(f.id);
    note.value = `${f.name} was removed.`;
    await refresh();
  } catch {
    problem.value = 'That file was not removed. Please try again.';
  }
}

onMounted(refresh);
defineExpose({ refresh });
</script>

<template>
  <div class="files-panel">
    <div v-if="canAdd" class="upload-box">
      <p class="hint">Accepted: {{ ACCEPTED }}. Up to {{ LIMIT }} each. Large files can take a while on a phone; keep this page open until it says the file was added.</p>
      <label v-if="mode !== 'client'" class="field">
        Add to
        <select v-model="target" :disabled="uploading">
          <option value="from_owner">From {{ ownerName }}: any file</option>
          <option value="proposal">From {{ ownerName }}: the proposal (marks the deal Proposal sent)</option>
          <option value="signed">Signed documents: any file (read-only for the client)</option>
          <option value="signed_agreement">Signed documents: the signed agreement (marks that step done)</option>
        </select>
      </label>
      <label class="button-link" :class="{ disabled: uploading }">
        <span>{{ uploading ? 'Uploading…' : 'Choose a file to upload' }}</span>
        <input class="sr-only" type="file" :disabled="uploading" @change="chosen" />
      </label>
      <progress v-if="progress !== null" :value="progress" max="1" aria-label="Upload progress">{{ Math.round(progress * 100) }}%</progress>
    </div>
    <p v-if="note" role="status" class="status-note">{{ note }}</p>
    <p v-if="problem" role="alert" class="problem">{{ problem }}</p>

    <section v-for="f in folders" :key="f.id" class="file-folder" :aria-labelledby="`folder-${f.id}`">
      <h3 :id="`folder-${f.id}`">{{ f.title }}</h3>
      <p class="hint">{{ f.hint }}</p>
      <ul v-if="inFolder(f.id).length" class="plain-list file-list">
        <li v-for="x in inFolder(f.id)" :key="x.id">
          <span class="file-name">{{ x.name }}</span>
          <span class="file-meta hint">{{ size(x.size) }}<template v-if="x.addedAt"> · added {{ formatDate(x.addedAt) }}</template></span>
          <span class="file-actions">
            <button type="button" class="secondary" @click="open(x)">Download<span class="sr-only"> {{ x.name }}</span></button>
            <button v-if="canRemove" type="button" class="link" @click="remove(x)">Remove<span class="sr-only"> {{ x.name }}</span></button>
          </span>
        </li>
      </ul>
      <p v-else-if="ready" class="hint">Nothing here yet.</p>
    </section>
  </div>
</template>
