<script setup lang="ts">
import { PROBLEMS, fillCopy } from '../copy/problems';
import ProblemNote from './ProblemNote.vue';
import { describe } from '../lib/problems';
import PortalIcon from './PortalIcon.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseInput from '../ui/BaseInput.vue';
// Files for one client: one list with who added each file, upload, download. The same panel
// serves the client (Files page) and the owner (client page). The owner can also add signed
// documents, which are read-only for clients.
import { computed, onMounted, ref } from 'vue';
import BaseProgress from '../ui/BaseProgress.vue';
import { formatDate } from '../lib/format';
import type { ClientLink, FileRecord, FilesApi, OutstandingFile } from '../lib/filesApi';
import FilterBar from './FilterBar.vue';
import { matchesSearch, useListFilters } from '../lib/useListFilters';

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
const outstanding = ref<OutstandingFile[]>([]);
const ready = ref(false);
const problem = ref('');
const helpNote = ref(false);
function fail(e: unknown, fallback: string, known: Record<string, string> = {}) {
  const r = describe(e, fallback, known);
  problem.value = r.text;
  helpNote.value = r.help && props.mode === 'client';
}
const note = ref('');
const progress = ref<number | null>(null);
const uploading = ref(false);
const target = ref<'from_owner' | 'proposal' | 'signed' | 'signed_agreement' | 'invoice'>(props.proposalOnly ? 'proposal' : 'from_owner');

// Files of the project that is open now (or of a contact with no project yet) come first.
// Files of earlier, closed projects are kept below, one group per project.
// Staff filters, kept in the address: ?q= search, ?status=outstanding (only what is still needed), ?by=client|owner.
const filters = useListFilters({ status: 'all', by: 'all' });
const showFilters = computed(() => props.mode !== 'client' && !props.proposalOnly);
const STATUS = [{ value: 'all', label: 'All' }, { value: 'outstanding', label: 'Outstanding' }];
const EXTRAS = [{ key: 'by', label: 'Uploaded by', options: [{ value: 'all', label: 'Anyone' }, { value: 'client', label: 'The client' }, { value: 'owner', label: 'You' }] }];
const roleOf = (x: FileRecord) => x.uploadedByRole ?? (x.folder === 'from_client' ? 'client' : 'owner');
const fileMatches = (x: FileRecord) =>
  !showFilters.value || (
    (filters.values.by === 'all' || roleOf(x) === filters.values.by) &&
    matchesSearch(filters.needle.value, x.name, x.forStep, x.uploadedBy));
const stillNeeded = computed(() => outstanding.value.filter((o) => !showFilters.value || matchesSearch(filters.needle.value, o.label, o.forStep)));
const onlyOutstanding = computed(() => showFilters.value && filters.values.status === 'outstanding');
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
// Two groups, the same on both ends: Agreements (the proposal, signed agreements and other legal
// documents, read-only for the client) and Project files (everything else).
const isAgreement = (x: FileRecord) => x.purpose === 'proposal' || x.purpose === 'signed_agreement' || x.folder === 'signed';
const shownFiles = computed(() => (props.proposalOnly ? current.value.filter((x) => x.purpose === 'proposal' || (x.purpose === undefined && x.folder === 'from_owner')) : current.value.filter(fileMatches)));
const groupsShown = computed(() => {
  const agreements = shownFiles.value.filter(isAgreement);
  const invoices = shownFiles.value.filter((x) => !isAgreement(x) && x.purpose === 'invoice');
  const project = shownFiles.value.filter((x) => !isAgreement(x) && x.purpose !== 'invoice');
  const list = [
    { id: 'agreements', title: 'Agreements', hint: props.mode === 'client' ? `The proposal and signed documents. ${props.ownerName} adds these; they cannot be changed or removed by you.` : 'The proposal and signed or legal documents. The client can read these but not change or remove them.', files: agreements },
    { id: 'project', title: 'Project files', hint: props.mode === 'client' ? `Files you and ${props.ownerName} share for your project.` : 'Files you and the client share for the project.', files: project },
    ...(invoices.length
      ? [{ id: 'invoices', title: 'Invoices', hint: props.mode === 'client' ? `Invoices ${props.ownerName} has sent you.` : 'Invoices for this client. The client can read and download them.', files: invoices }]
      : []),
  ];
  return props.proposalOnly ? list.slice(0, 1) : list;
});
const noFiles = computed(() => ready.value && shownFiles.value.length === 0);
const nothingAtAll = computed(() => ready.value && list.value.length === 0 && outstanding.value.length === 0 && links.value.length === 0);
/** Who added the file, in words the reader uses ("You" for their own). */
function addedBy(x: FileRecord): string {
  const role = x.uploadedByRole ?? (x.folder === 'from_client' ? 'client' : 'owner');
  if (role === 'owner') return props.mode === 'owner' ? 'You' : props.ownerName;
  if (props.mode === 'client' && (x.mine ?? true)) return 'You';
  return x.uploadedBy || (props.mode === 'client' ? 'A teammate' : 'The client');
}
const canAdd = computed(() => props.mode !== 'assistant' && !props.previewOnly && !props.uploadsWaiting);
// The owner removes any file. A client removes only a file they added themselves; signed documents stay.
const canRemove = (x: FileRecord) =>
  !props.previewOnly && !!props.files.remove && (props.mode === 'owner' || (props.mode === 'client' && x.folder === 'from_client' && (x.mine ?? true)));

// The wording is in copy/problems.ts; the accepted types and the size limit are filled in here.
const REASONS: Record<string, string> = Object.fromEntries(
  Object.entries(PROBLEMS.uploadFiles).map(([code, text]) => [code, fillCopy(text, { accepted: ACCEPTED, limit: LIMIT })]),
);

// Sizes in the units phones and Finder show (1 GB = 1,000,000,000 bytes), so the number matches what the user sees.
function size(n: number) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)} GB`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1e3))} KB`;
}

// ---- rename: the client team renames what it uploaded (the ending, such as .pdf, stays)
const renaming = ref<{ id: string; name: string } | null>(null);
const canRename = (x: FileRecord) => props.mode === 'client' && !props.previewOnly && !!props.files.rename && x.folder === 'from_client' && !x.readOnly;
/** The name without its ending, so the person only types the part they mean to change. */
const ending = (name: string) => /\.[A-Za-z0-9]{1,8}$/.exec(name)?.[0] ?? '';
function startRename(x: FileRecord) {
  const e = ending(x.name);
  renaming.value = { id: x.id, name: e ? x.name.slice(0, -e.length) : x.name };
}
async function saveRename(x: FileRecord) {
  const r = renaming.value;
  if (!r || !props.files.rename) return;
  if (!r.name.trim()) {
    problem.value = 'Type a name for the file first.';
    return;
  }
  problem.value = '';
  try {
    const saved = await props.files.rename(x.id, r.name.trim());
    note.value = `${x.name} is now called ${saved}.`;
    renaming.value = null;
    await refresh();
  } catch (e) {
    fail(e, 'That name was not saved. Please try again.');
  }
}

// ---- links: a shared folder, a video or a page, listed beside the files
const links = ref<ClientLink[]>([]);
const canAddLink = computed(() => props.mode === 'client' && canAdd.value && !!props.files.addLink);
const canRemoveLink = (l: ClientLink) => !props.previewOnly && !!props.files.removeLink && (props.mode === 'owner' || (props.mode === 'client' && l.addedByRole === 'client'));
const linkForm = ref<{ title: string; url: string } | null>(null);
const linkWho = (l: ClientLink) => (l.addedByRole === 'owner' ? (props.mode === 'owner' ? 'You' : props.ownerName) : props.mode === 'client' && l.mine ? 'You' : l.addedBy || (props.mode === 'client' ? 'A teammate' : 'The client'));
async function saveLink() {
  const f = linkForm.value;
  if (!f || !props.files.addLink) return;
  const url = f.url.trim();
  if (!f.title.trim()) {
    problem.value = 'Give the link a short name, so everyone knows what it is.';
    return;
  }
  if (!/^https:\/\/\S+$/.test(url)) {
    problem.value = 'The link needs to start with https://. Copy it from the address bar and paste it here.';
    return;
  }
  problem.value = '';
  try {
    await props.files.addLink(f.title.trim(), url);
    note.value = `${f.title.trim()} was added.`;
    linkForm.value = null;
    await refresh();
  } catch (e) {
    fail(e, 'That link was not added. Please try again.');
  }
}
async function removeLink(l: ClientLink) {
  if (!props.files.removeLink || !window.confirm(`Remove the link ${l.title}? The page it points to is not changed.`)) return;
  problem.value = '';
  try {
    await props.files.removeLink(l.id);
    note.value = `${l.title} was removed.`;
    await refresh();
  } catch (e) {
    fail(e, 'That link was not removed. Please try again.');
  }
}

// ---- the client's own checklist: tick what you have ready. Only your team sees these ticks; the owner still
// marks each document Received when it arrives.
const ticked = ref<Set<string>>(new Set());
const canTick = computed(() => props.mode === 'client' && !props.previewOnly && !!props.files.setTick);
async function toggleTick(o: OutstandingFile, on: boolean) {
  if (!props.files.setTick) return;
  const next = new Set(ticked.value);
  if (on) next.add(o.id);
  else next.delete(o.id);
  ticked.value = next;
  try {
    await props.files.setTick(o.id, on);
  } catch (e) {
    const back = new Set(ticked.value);
    if (on) back.delete(o.id);
    else back.add(o.id);
    ticked.value = back;
    fail(e, 'That tick was not saved. Please try again.');
  }
}

async function refresh() {
  if (props.files.links) links.value = await props.files.links().catch(() => links.value);
  if (canTick.value && props.files.ticks) ticked.value = new Set(await props.files.ticks().catch(() => [...ticked.value]));
  try {
    if (props.files.overview) {
      const r = await props.files.overview();
      list.value = r.files;
      outstanding.value = r.outstanding;
    } else list.value = await props.files.list();
  } catch (e) {
    fail(e, PROBLEMS.loadFiles);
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
        : target.value === 'proposal' || target.value === 'signed_agreement' || target.value === 'invoice'
          ? { purpose: target.value }
          : { folder: target.value },
      (p) => (progress.value = p),
    );
    note.value = `${file.name} was added.`;
    await refresh();
  } catch (e) {
    fail(e, REASONS.upload_failed!, REASONS);
  } finally {
    uploading.value = false;
    progress.value = null;
  }
}

async function open(f: FileRecord) {
  problem.value = '';
  try {
    window.location.assign(await props.files.downloadUrl(f.id));
  } catch (e) {
    fail(e, PROBLEMS.fileDidNotOpen);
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
  } catch (e) {
    fail(e, PROBLEMS.fileNotRemoved);
  }
}

onMounted(refresh);
defineExpose({ refresh });
</script>

<template>
  <div class="files-panel">
    <div v-if="canAdd" class="upload-box">
      <p class="hint">Accepted: {{ ACCEPTED }}. Up to {{ LIMIT }} each. Large files can take a while on a phone; keep this page open until it says the file was added.</p>
      <div class="upload-row">
        <label v-if="mode !== 'client' && !proposalOnly" class="field">
          Add to
          <BaseSelect v-model="target" :disabled="uploading">
            <option value="from_owner">Project files: any file</option>
            <option value="invoice">Invoices: an invoice for the client</option>
            <option value="signed">Additional agreements: an amendment or other signed or legal document</option>
          </BaseSelect>
        </label>
        <label class="button-link" :class="{ disabled: uploading }">
          <PortalIcon name="upload" /><span>{{ uploading ? 'Uploading…' : 'Choose a file to upload' }}</span>
          <input class="sr-only" type="file" :disabled="uploading" @change="chosen" />
        </label>
      </div>
      <BaseProgress v-if="progress !== null" :value="progress" label="Upload progress" />
    </div>
    <p v-if="uploadsWaiting" class="hint">Uploads open once your project is set up. Anything {{ ownerName }} shares with you, such as your proposal, is listed below.</p>
    <p v-if="note" role="status" class="status-note">{{ note }}</p>
    <ProblemNote :text="problem" :help="helpNote" />

    <FilterBar v-if="showFilters && !nothingAtAll" :filters="filters" label="files" placeholder="File name or step" :status="{ label: 'Show', options: STATUS }" :extras="EXTRAS" />

    <p v-if="nothingAtAll" class="hint file-folder">No files yet.</p>
    <template v-else>
      <section v-if="outstanding.length && !proposalOnly" class="file-folder still-needed" aria-labelledby="files-needed">
        <h2 id="files-needed">Still needed</h2>
        <p class="hint">{{ mode === 'client' ? 'When you have a moment, these are what we are waiting for. You can add them with the button above.' : 'Documents asked for in the client\'s steps that have not arrived yet.' }}</p>
        <p v-if="canTick" class="hint">Tick each one your team has ready, as your own checklist. Only your team sees these ticks. {{ ownerName }} marks each document Received once it arrives.</p>
        <div v-if="stillNeeded.length" :class="mode === 'client' ? 'table-wrap' : 'data-wrap'">
          <table :class="mode === 'client' ? 'stack-table files-table needed-table' : 'data-table'">
            <caption class="sr-only">Documents still needed</caption>
            <thead><tr><th v-if="canTick" scope="col">Ready</th><th scope="col">Document</th><th scope="col">For which step</th></tr></thead>
            <tbody>
              <tr v-for="o in stillNeeded" :key="o.id" :class="{ 'is-ticked': ticked.has(o.id) }">
                <td v-if="canTick" data-label="Ready" class="tick-cell">
                  <input :id="`tick-${o.id}`" type="checkbox" :checked="ticked.has(o.id)" @change="toggleTick(o, ($event.target as HTMLInputElement).checked)" />
                  <label :for="`tick-${o.id}`" class="sr-only">We have {{ o.label }} ready</label>
                </td>
                <td data-label="Document"><strong class="file-name">{{ o.label }}</strong></td>
                <td data-label="For which step">{{ o.forStep }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="hint">Nothing matches.</p>
      </section>
      <p v-else-if="ready && !proposalOnly && (mode === 'client' || onlyOutstanding)" class="hint file-folder">{{ mode === 'client' ? 'Nothing is waiting for you right now.' : 'Nothing is outstanding.' }}</p>

      <template v-if="!onlyOutstanding">
        <h2 v-if="!proposalOnly" id="files-received" class="received-heading">Received</h2>
        <p v-if="noFiles" class="hint file-folder">{{ showFilters && filters.isFiltered.value ? 'No files match these filters.' : 'No files yet.' }}</p>
        <section v-for="g in noFiles ? [] : groupsShown" :key="g.id" class="file-folder" :aria-labelledby="`group-${g.id}`">
          <h3 :id="`group-${g.id}`">{{ g.title }}</h3>
          <p class="hint">{{ g.hint }}</p>
          <div v-if="g.files.length" :class="mode === 'client' ? 'table-wrap' : 'data-wrap'">
            <table :class="mode === 'client' ? 'stack-table files-table' : 'data-table'">
              <caption class="sr-only">{{ g.title }}</caption>
              <thead><tr><th scope="col">Name</th><th scope="col">For which step</th><th scope="col">Uploaded by</th><th scope="col">Added</th><th scope="col">Size</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
              <tbody>
                <tr v-for="x in g.files" :key="x.id">
                  <td data-label="Name">
                    <form v-if="renaming?.id === x.id" class="rename-form" novalidate @submit.prevent="saveRename(x)">
                      <label :for="`rename-${x.id}`" class="sr-only">New name for {{ x.name }}</label>
                      <span class="rename-field"><BaseInput :id="`rename-${x.id}`" v-model="renaming.name" maxlength="190" /><span v-if="ending(x.name)" class="hint">{{ ending(x.name) }}</span></span>
                      <span class="row-actions">
                        <BaseButton type="submit" class="compact" icon="check">Save name</BaseButton>
                        <BaseButton type="button" variant="secondary" class="compact" icon="close" @click="renaming = null">Cancel</BaseButton>
                      </span>
                    </form>
                    <strong v-else class="file-name">{{ x.name }}</strong>
                  </td>
                  <td data-label="For which step" class="file-col">{{ x.forStep ?? 'Not tied to a step' }}</td>
                  <td data-label="Uploaded by" class="file-col">{{ addedBy(x) }}</td>
                  <td data-label="Added" class="file-col">{{ x.addedAt ? formatDate(x.addedAt) : 'Date not recorded' }}</td>
                  <td data-label="Size" class="file-col">{{ size(x.size) }}</td>
                  <td data-label="Actions" class="file-actions">
                    <BaseButton type="button" variant="secondary" class="compact" :disabled="previewOnly" @click="open(x)" icon="download">Download<span class="sr-only"> {{ x.name }}</span></BaseButton>
                    <BaseButton v-if="canRename(x) && renaming?.id !== x.id" type="button" variant="secondary" class="compact" @click="startRename(x)" icon="pencil" icon-only title="Rename">Rename<span class="sr-only"> {{ x.name }}</span></BaseButton>
                    <BaseButton v-if="canRemove(x)" type="button" variant="danger" class="compact" @click="remove(x)" icon="trash" icon-only title="Remove">Remove<span class="sr-only"> {{ x.name }}</span></BaseButton>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else class="hint">Nothing here yet.</p>
        </section>

        <section v-if="!proposalOnly && (links.length || canAddLink)" class="file-folder links-folder" aria-labelledby="files-links">
          <h3 id="files-links">Links</h3>
          <p class="hint">{{ mode === 'client' ? `Links to things that live somewhere else, such as a shared folder or a video. Everyone on your team and ${ownerName} can open them.` : 'Links the client team added, such as a shared folder or a video.' }}</p>
          <ul v-if="links.length" class="plain-list link-list">
            <li v-for="l in links" :key="l.id">
              <span class="link-main">
                <a :href="l.url" target="_blank" rel="noopener noreferrer" class="file-name">{{ l.title }}<span class="sr-only"> (opens in a new tab)</span></a>
                <span class="file-meta hint">Added by {{ linkWho(l) }} on {{ formatDate(l.addedAt) }}</span>
              </span>
              <BaseButton v-if="canRemoveLink(l)" type="button" variant="danger" class="compact" @click="removeLink(l)" icon="trash" icon-only title="Remove link">Remove link<span class="sr-only"> {{ l.title }}</span></BaseButton>
            </li>
          </ul>
          <p v-else class="hint">No links yet.</p>
          <BaseButton v-if="canAddLink && !linkForm" type="button" variant="secondary" icon="plus" @click="linkForm = { title: '', url: '' }">Add a link</BaseButton>
          <form v-if="linkForm" class="confirm link-form" novalidate @submit.prevent="saveLink">
            <label for="link-title">What is it?</label>
            <BaseInput id="link-title" v-model="linkForm.title" maxlength="200" placeholder="For example: Training videos folder" />
            <label for="link-url">Link (starts with https://)</label>
            <BaseInput id="link-url" v-model="linkForm.url" type="url" inputmode="url" maxlength="2000" />
            <div class="row-actions">
              <BaseButton type="submit" icon="check">Add link</BaseButton>
              <BaseButton type="button" variant="secondary" icon="close" @click="linkForm = null">Cancel</BaseButton>
            </div>
          </form>
        </section>
      </template>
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
            <span class="file-meta hint">{{ size(x.size) }} · added by {{ addedBy(x) }}<template v-if="x.addedAt"> on {{ formatDate(x.addedAt) }}</template><template v-if="x.expiresAt"> · available until {{ formatDate(x.expiresAt) }}</template></span>
            <span class="file-actions">
              <BaseButton type="button" variant="secondary" :disabled="previewOnly" @click="open(x)" icon="download">Download<span class="sr-only"> {{ x.name }}</span></BaseButton>
              <BaseButton v-if="canRemove(x)" type="button" variant="link" @click="remove(x)">Remove<span class="sr-only"> {{ x.name }}</span></BaseButton>
            </span>
          </li>
        </ul>
      </section>
    </details>
  </div>
</template>

<style scoped>
.rename-form { display: grid; gap: .5rem; }
.rename-field { display: flex; align-items: center; gap: .35rem; }
.rename-field :deep(input) { min-width: 0; flex: 1; }
.link-list li { display: flex; align-items: center; justify-content: space-between; gap: .75rem; padding: .5rem 0; border-top: 1px solid var(--row-line); }
.link-list li:first-child { border-top: 0; }
.link-main { display: grid; gap: .1rem; min-width: 0; overflow-wrap: anywhere; }
.link-form { margin-top: .75rem; }
.tick-cell input { width: 1.25rem; height: 1.25rem; accent-color: var(--done-fg); }
tr.is-ticked .file-name { color: var(--muted); }
</style>
