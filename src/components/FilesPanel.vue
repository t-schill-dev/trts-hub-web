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
  /** A contact who is not a client yet: one upload, the proposal, and nothing else. */
  proposalOnly?: boolean;
  /** The staff preview of a client's Files page: the same list, nothing can be uploaded or downloaded. */
  previewOnly?: boolean;
  /** A client whose project is not set up yet: they can open what we shared (the proposal), not upload. */
  uploadsWaiting?: boolean;
}>();

const ACCEPTED = 'PDF, Word, Excel, PowerPoint, PNG, JPG, text, CSV, MP4 or MP3';
// The limit is 1,073,741,824 bytes (1 GiB), which phones show as 1.1 GB.
const LIMIT = size(1024 ** 3);

const list = ref<FileRecord[]>([]);
const ready = ref(false);
const problem = ref('');
const note = ref('');
const progress = ref<number | null>(null);
const uploading = ref(false);
const target = ref<'from_owner' | 'proposal' | 'signed' | 'signed_agreement'>(props.proposalOnly ? 'proposal' : 'from_owner');

const folders = computed<{ id: Folder; title: string; hint: string }[]>(() => {
  const mine = props.mode === 'client';
  return [
    { id: 'from_client', title: mine ? 'From you' : 'From the client', hint: mine ? 'Files you have sent us.' : 'Files the client uploaded.' },
    { id: 'from_owner', title: `From ${props.ownerName}`, hint: `Files ${props.ownerName} shared with you.`.replace('with you', mine ? 'with you' : 'with the client') },
    { id: 'signed', title: 'Signed documents', hint: 'Signed copies. They cannot be changed or removed by you.' },
  ];
});
// Files of the project that is open now (or of a contact with no project yet) come first.
// Files of earlier, closed projects are kept below, one group per project.
const isCurrent = (x: FileRecord) => !x.projectId || x.projectPhase !== 'closed';
const current = computed(() => list.value.filter(isCurrent));
const earlier = computed(() => {
  const groups = new Map<string, { id: string; name: string; files: FileRecord[]; removed: number; removedOn: string | null }>();
  for (const x of list.value) {
    if (isCurrent(x)) continue;
    const g = groups.get(x.projectId!) ?? { id: x.projectId!, name: x.projectName ?? 'Earlier project', files: [], removed: 0, removedOn: null };
    // A file past its expiry date is deleted from storage: the project stays listed, the file does not.
    if (x.expiredAt) {
      g.removed += 1;
      if (!g.removedOn || x.expiredAt > g.removedOn) g.removedOn = x.expiredAt;
    } else g.files.push(x);
    groups.set(x.projectId!, g);
  }
  return [...groups.values()];
});
const inFolder = (f: Folder) => current.value.filter((x) => x.folder === f);
const visibleFolders = computed(() => (props.proposalOnly ? folders.value.filter((f) => f.id === 'from_owner') : folders.value));
/** Staff pages: when every folder is empty, one line says so instead of three empty blocks. */
const staffAllEmpty = computed(() => props.mode !== 'client' && ready.value && visibleFolders.value.length > 1 && visibleFolders.value.every((f) => inFolder(f.id).length === 0));
const canAdd = computed(() => props.mode !== 'assistant' && !props.previewOnly && !props.uploadsWaiting);
// The owner removes any file. A client removes only what they sent ("From you"); signed documents stay.
const canRemove = (x: FileRecord) =>
  !props.previewOnly && !!props.files.remove && (props.mode === 'owner' || (props.mode === 'client' && x.folder === 'from_client'));

const REASONS: Record<string, string> = {
  file_type_not_accepted: `That file type is not accepted. Accepted: ${ACCEPTED}.`,
  file_rejected: 'The file that arrived did not match its name or size, so it was not saved. Please try again.',
  upload_missing: 'The file did not finish uploading. Please try again.',
  upload_failed: 'The upload did not finish. Check your connection and try again; nothing was saved.',
  upload_connection_lost: 'The connection dropped while the file was sending, so nothing was saved. Try again on Wi-Fi, and keep the screen on until it says the file was added.',
  upload_file_unreadable: 'This phone could not read the file, so nothing was sent. If the video is in iCloud, save it to the phone first, then try again.',
  upload_start_failed: 'The upload could not start, so nothing was sent. Please try again. If it fails again, let us know the time.',
  upload_check_failed: 'The file was sent, but the last check did not finish, so it was not saved. Please try again. If it fails again, let us know the time.',
  upload_refused: 'The file storage did not accept the upload, so nothing was saved. Please try again. If it fails again, let us know the time.',
  storage_unavailable: 'File storage is not available just now. Please try again later.',
  storage_local_only: 'File uploads do not work on a local copy of the portal. Please upload on the UAT portal instead.',
  invalid_input: `Choose a file up to ${LIMIT}.`,
};

// Sizes in the units phones and Finder show (1 GB = 1,000,000,000 bytes), so the number matches what the user sees.
function size(n: number) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)} GB`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1e3))} KB`;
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
  if (!window.confirm(props.mode === 'client' ? `Remove ${f.name}? We delete it from our storage and it cannot be undone.` : `Remove ${f.name}? This cannot be undone.`)) return;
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
      <label v-if="mode !== 'client' && !proposalOnly" class="field">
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
    <p v-if="uploadsWaiting" class="hint">Uploads open once your project is set up. Anything {{ ownerName }} shares with you, such as your proposal, is listed below.</p>
    <p v-if="note" role="status" class="status-note">{{ note }}</p>
    <p v-if="problem" role="alert" class="problem">{{ problem }}</p>

    <p v-if="staffAllEmpty" class="hint file-folder">No files yet in {{ visibleFolders.map((f) => f.title).join(', ') }}.</p>
    <template v-else>
    <section v-for="f in visibleFolders" :key="f.id" class="file-folder" :aria-labelledby="`folder-${f.id}`">
      <h3 :id="`folder-${f.id}`">{{ f.title }}</h3>
      <p class="hint">{{ f.hint }}</p>
      <ul v-if="inFolder(f.id).length" class="plain-list file-list">
        <li v-for="x in inFolder(f.id)" :key="x.id">
          <span class="file-name">{{ x.name }}</span>
          <span class="file-meta hint">{{ size(x.size) }}<template v-if="x.addedAt"> · added {{ formatDate(x.addedAt) }}</template></span>
          <span class="file-actions">
            <button type="button" class="secondary" :disabled="previewOnly" @click="open(x)">Download<span class="sr-only"> {{ x.name }}</span></button>
            <button v-if="canRemove(x)" type="button" class="link" @click="remove(x)">Remove<span class="sr-only"> {{ x.name }}</span></button>
          </span>
        </li>
      </ul>
      <p v-else-if="ready" class="hint">Nothing here yet.</p>
    </section>
    </template>

    <details v-if="earlier.length && !proposalOnly" class="earlier-projects">
      <summary>Earlier projects ({{ earlier.length }})</summary>
      <section v-for="g in earlier" :key="g.id" class="file-folder" :aria-labelledby="`project-${g.id}`">
        <h3 :id="`project-${g.id}`">{{ g.name }}</h3>
        <p v-if="g.removed" class="hint">
          {{ g.removed === 1 ? '1 file was' : `${g.removed} files were` }} removed on {{ formatDate(g.removedOn!) }}, 6 months after the project closed.
        </p>
        <ul v-if="g.files.length" class="plain-list file-list">
          <li v-for="x in g.files" :key="x.id">
            <span class="file-name">{{ x.name }}</span>
            <span class="file-meta hint">{{ size(x.size) }}<template v-if="x.addedAt"> · added {{ formatDate(x.addedAt) }}</template><template v-if="x.expiresAt"> · available until {{ formatDate(x.expiresAt) }}</template></span>
            <span class="file-actions">
              <button type="button" class="secondary" :disabled="previewOnly" @click="open(x)">Download<span class="sr-only"> {{ x.name }}</span></button>
              <button v-if="canRemove(x)" type="button" class="link" @click="remove(x)">Remove<span class="sr-only"> {{ x.name }}</span></button>
            </span>
          </li>
        </ul>
      </section>
    </details>
  </div>
</template>
