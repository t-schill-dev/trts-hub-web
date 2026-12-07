<script setup lang="ts">
import PortalIcon from '../../components/PortalIcon.vue';
import BaseInput from '../../ui/BaseInput.vue';
import BaseSelect from '../../ui/BaseSelect.vue';
import BaseButton from '../../ui/BaseButton.vue';
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { z } from 'zod';
import type { importBatch, importContactsResponse } from '../../contract';
import { formatDateShort } from '../../lib/format';
import {
  DUPLICATE_WORDS, FIELDS, MAX_BYTES, MAX_ROWS, PROBLEM_WORDS, TEMPLATE, WARNING_WORDS,
  buildRows, guessMapping, parseCsv, toCsv, type FieldKey,
} from '../../lib/csvImport';
import { useSession } from '../../stores/session';
import ImportProgress from '../../components/ImportProgress.vue';
import { countUp } from '../../lib/motion';
import '../../preview/preview.css';

type Check = z.infer<typeof importContactsResponse>;
type Batch = z.infer<typeof importBatch>;

const session = useSession();
const step = ref<'file' | 'match' | 'check' | 'done'>('file');
const fileName = ref('');
const table = ref<string[][]>([]);
const mapping = ref<(FieldKey | '')[]>([]);
const extraTag = ref('');
const result = ref<Check | null>(null);
const outcome = ref<Check | null>(null);
const busy = ref(false);
// The "added" number ticks up on the Done screen (instant with reduced motion). The final number is also in the text.
const counted = ref(0);
let cancelCount: () => void = () => {};
const problem = ref('');
const batches = ref<Batch[]>([]);
const undone = ref('');

const headers = computed(() => table.value[0] ?? []);
const rowCount = computed(() => Math.max(0, table.value.length - 1));
const mappedFields = computed(() => new Set(mapping.value.filter(Boolean) as FieldKey[]));
/** The server needs a name to make a row; the screen says so before the check, so Next never fails. */
const hasName = computed(() => mappedFields.value.has('organization') || mappedFields.value.has('contactName'));
/** The same portal field chosen for two columns is joined; tell the owner instead of surprising them. */
const doubled = computed(() => {
  const seen = new Set<string>(); const twice = new Set<string>();
  for (const k of mapping.value) if (k) { if (seen.has(k)) twice.add(k); seen.add(k); }
  return [...twice].map((k) => FIELDS.find((f) => f.key === k)?.label ?? k);
});
const sample = (col: number) => table.value.slice(1, 4).map((r) => r[col] ?? '').filter(Boolean).join(' · ');

const wordsFor = (code: string) => PROBLEM_WORDS[code] ?? code;

async function loadBatches() {
  try { batches.value = await adminApi.crmImports(); } catch { /* the list is a convenience */ }
}
onMounted(loadBatches);

function say(e: unknown, fallback: string) {
  return e instanceof ApiError ? explain(e.code, e.field) : fallback;
}

async function chosen(ev: Event) {
  problem.value = '';
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  if (file.size > MAX_BYTES) { problem.value = 'That file is over 1 MB. Split it and import the parts one at a time.'; return; }
  const parsed = parseCsv(await file.text());
  if (parsed.length < 2) { problem.value = 'We could not find any rows. The first line must be the column names, with the people below it.'; return; }
  if (parsed.length - 1 > MAX_ROWS) { problem.value = `A file can have up to ${MAX_ROWS.toLocaleString('en-US')} rows. This one has ${(parsed.length - 1).toLocaleString('en-US')}. Split it and import the parts one at a time.`; return; }
  fileName.value = file.name;
  table.value = parsed;
  mapping.value = guessMapping(parsed[0]!);
  result.value = null;
  step.value = 'match';
}

function download(name: string, rows: string[][]) {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}
const downloadTemplate = () => download('contacts-import-template.csv', TEMPLATE);

async function runCheck() {
  busy.value = true; problem.value = '';
  try {
    result.value = await adminApi.crmImport({ fileName: fileName.value, dryRun: true, rows: buildRows(table.value, mapping.value, extraTag.value) });
    step.value = 'check';
  } catch (e) {
    problem.value = say(e, 'We could not check the file. Please try again.');
  } finally { busy.value = false; }
}
async function runImport() {
  busy.value = true; problem.value = '';
  try {
    outcome.value = await adminApi.crmImport({ fileName: fileName.value, dryRun: false, rows: buildRows(table.value, mapping.value, extraTag.value) });
    step.value = 'done';
    cancelCount();
    cancelCount = countUp(0, outcome.value.summary.organizations, (n) => { counted.value = n; });
    await loadBatches();
  } catch (e) {
    problem.value = say(e, 'The import did not finish. Nothing partial is kept for the part that failed: check the list of imports below before trying again.');
  } finally { busy.value = false; }
}
function restart() {
  step.value = 'file'; table.value = []; mapping.value = []; result.value = null; outcome.value = null; extraTag.value = ''; problem.value = '';
}
async function undo(b: Batch) {
  busy.value = true; problem.value = ''; undone.value = '';
  try {
    const r = await adminApi.crmUndoImport(b.id);
    undone.value = `Undone: ${r.removed} removed.` + (r.kept.length ? ` Kept because they have been worked on since: ${r.kept.map((k) => k.name).join(', ')}.` : '');
    await loadBatches();
  } catch (e) {
    problem.value = say(e, 'We could not undo that import. Please try again.');
  } finally { busy.value = false; }
}

/** The rows that need fixing, as a CSV in the file's own columns plus a Problem column. */
function downloadProblems() {
  if (!result.value) return;
  const bad = new Map(result.value.rows.filter((r) => r.status === 'problem').map((r) => [r.line, r.problems.map(wordsFor).join('; ')]));
  const rows = [[...headers.value, 'Problem'], ...table.value.slice(1).flatMap((cells, i) => (bad.has(i + 2) ? [[...cells, bad.get(i + 2)!]] : []))];
  download('rows-to-fix.csv', rows);
}
const lineText = (line: number) => `Line ${line}`;
const flagged = computed(() => (result.value?.rows ?? []).filter((r) => r.status !== 'add' || r.warnings.length));
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Import contacts</h1>
      <p class="lead-line">Bring a CSV file into Contacts. Nothing is saved until you press Import, and you can undo an import for 7 days.</p>
    </div>
    <div class="head-actions"><router-link class="button-link secondary" :to="{ name: 'admin-contacts' }"><PortalIcon name="arrowLeft" />Back to Contacts</router-link></div>
  </div>

  <p v-if="!session.isOwner" class="note" role="status">Only the owner can import. You can see past imports below.</p>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  <p v-if="undone" class="ok" role="status">{{ undone }}</p>

  <section v-if="session.isOwner && step === 'file'" class="card" aria-labelledby="imp-file">
    <h2 id="imp-file">1. Choose your file</h2>
    <p>A CSV with the column names on the first line. Up to {{ MAX_ROWS.toLocaleString('en-US') }} rows and 1 MB. Column names from your Macro export work as they are: you match them on the next screen.</p>
    <label for="imp-input">CSV file</label>
    <input id="imp-input" type="file" accept=".csv,text/csv" @change="chosen" />
    <p class="hint"><BaseButton type="button" variant="secondary" class="compact" @click="downloadTemplate" icon="download" title="Download a blank spreadsheet with the right columns">Template</BaseButton> A starting file with every column and one example row.</p>
    <p class="hint">An organization with no Stage stays in Contacts and never appears in the Pipeline. Email is optional.</p>
  </section>

  <section v-if="session.isOwner && step === 'match'" class="card wide-card" aria-labelledby="imp-match">
    <h2 id="imp-match">2. Match the columns</h2>
    <p>{{ fileName }}: {{ rowCount }} rows. Pick where each column goes. A column set to Ignore is not imported.</p>
    <div class="table-wrap">
      <table class="stack-table">
        <thead><tr><th>Column in your file</th><th>Example</th><th>Goes to</th></tr></thead>
        <tbody>
          <tr v-for="(h, i) in headers" :key="i">
            <td data-label="Column in your file"><strong>{{ h }}</strong></td>
            <td data-label="Example" class="hint">{{ sample(i) }}</td>
            <td data-label="Goes to">
              <label :for="`map-${i}`" class="sr-only">Where {{ h }} goes</label>
              <BaseSelect :id="`map-${i}`" v-model="mapping[i]">
                <option value="">Ignore</option>
                <option v-for="f in FIELDS" :key="f.key" :value="f.key">{{ f.label }}</option>
              </BaseSelect>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div style="margin-top:16px">
      <label for="imp-tag">Add a tag to every row (optional)</label>
      <BaseInput id="imp-tag" v-model="extraTag" maxlength="40" aria-describedby="imp-tag-hint" />
      <span id="imp-tag-hint" class="hint">For example RFP, so you can find this batch in Contacts.</span>
    </div>
    <p v-if="!hasName" class="problem" role="alert">Choose a column for Organization or Contact name. Each person needs one of them.</p>
    <p v-if="doubled.length" class="note" role="status">Two columns go to {{ doubled.join(', ') }}. Their values are joined.</p>
    <div class="actions" style="margin-top:16px">
      <BaseButton type="button" :disabled="!hasName || busy" @click="runCheck" icon="check">{{ busy ? 'Checking…' : 'Check' }}</BaseButton>
      <BaseButton type="button" variant="secondary" @click="restart" icon="upload">Other file</BaseButton>
    </div>
  </section>

  <section v-if="session.isOwner && step === 'check' && result" class="card wide-card" aria-labelledby="imp-check">
    <h2 id="imp-check">3. Check, then import</h2>
    <p role="status">
      <strong>{{ result.summary.add }}</strong> rows will be added as
      <strong>{{ result.summary.organizations }}</strong> organizations
      <template v-if="result.summary.duplicate">, <strong>{{ result.summary.duplicate }}</strong> are already in the portal and will be skipped</template>
      <template v-if="result.summary.problem">, <strong>{{ result.summary.problem }}</strong> have a problem and will be left out</template>.
      Nothing has been saved yet.
    </p>
    <div v-if="flagged.length" class="table-wrap">
      <table class="stack-table">
        <thead><tr><th>Row</th><th>What happens</th><th>Why</th></tr></thead>
        <tbody>
          <tr v-for="r in flagged" :key="r.line">
            <td data-label="Row">{{ lineText(r.line) }}</td>
            <td data-label="What happens">
              <span class="tag" :class="r.status === 'add' ? 'tag-soon' : r.status === 'duplicate' ? 'tag-today' : 'tag-overdue'">
                {{ r.status === 'add' ? 'Added, with a note' : r.status === 'duplicate' ? 'Skipped' : 'Left out' }}
              </span>
            </td>
            <td data-label="Why">
              <template v-if="r.status === 'problem'">{{ r.problems.map(wordsFor).join('. ') }}</template>
              <template v-else-if="r.status === 'duplicate' && r.match">Already in the portal as {{ r.match.name }} ({{ r.match.reasons.map((x) => DUPLICATE_WORDS[x] ?? x).join(', ') }})</template>
              <template v-else>
                {{ r.warnings.map((w) => WARNING_WORDS[w] ?? w).join('. ') }}<template v-if="r.match">: {{ r.match.name }}</template>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="actions" style="margin-top:16px">
      <BaseButton type="button" :disabled="busy || result.summary.add === 0" @click="runImport" icon="download">{{ busy ? 'Importing…' : `Import ${result.summary.add} rows` }}</BaseButton>
      <BaseButton v-if="result.summary.problem" type="button" variant="secondary" @click="downloadProblems" icon="download" title="Download the rows with problems so you can fix them and import again">Rows to fix</BaseButton>
      <BaseButton type="button" variant="secondary" @click="step = 'match'" icon="pencil">Change columns</BaseButton>
    </div>
    <ImportProgress :running="busy && step === 'check'" :rows="result.summary.add" />
  </section>

  <section v-if="step === 'done' && outcome" class="card" aria-labelledby="imp-done">
    <h2 id="imp-done">Done</h2>
    <p role="status">
      <strong class="m-fade-in"><span aria-hidden="true">{{ counted }}</span><span class="sr-only">{{ outcome.summary.organizations }}</span> added.</strong>
      Added {{ outcome.summary.organizations }} organizations and {{ outcome.summary.contacts }} people<template v-if="outcome.summary.deals">, with {{ outcome.summary.deals }} on the Pipeline</template>.
      <template v-if="outcome.summary.duplicate + outcome.summary.problem">Skipped {{ outcome.summary.duplicate + outcome.summary.problem }} rows.</template>
      No emails were sent and no automations ran.
    </p>
    <div class="actions">
      <router-link class="button-link" :to="{ name: 'admin-contacts' }"><PortalIcon name="users" />Open Contacts</router-link>
      <BaseButton type="button" variant="secondary" @click="restart" icon="download">Import more</BaseButton>
    </div>
  </section>

  <section v-if="batches.length" class="card wide-card" aria-labelledby="imp-past">
    <h2 id="imp-past">Past imports</h2>
    <div class="table-wrap">
      <table class="stack-table">
        <thead><tr><th>File</th><th>When</th><th>Added</th><th><span class="sr-only">Undo</span></th></tr></thead>
        <tbody>
          <tr v-for="b in batches" :key="b.id">
            <td data-label="File">{{ b.fileName }}</td>
            <td data-label="When" class="nowrap">{{ formatDateShort(b.createdAt) }}</td>
            <td data-label="Added">
              {{ b.organizationsAdded }} organizations, {{ b.contactsAdded }} people<template v-if="b.dealsAdded">, {{ b.dealsAdded }} on the Pipeline</template>
              <div v-if="b.undoneAt" class="row-sub">Undone: {{ b.organizationsRemoved }} removed</div>
            </td>
            <td data-label="Undo">
              <BaseButton v-if="session.isOwner && b.canUndo" type="button" variant="secondary" class="compact" :disabled="busy" @click="undo(b)" icon="undo">Undo<span class="sr-only"> import of {{ b.fileName }}</span></BaseButton>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="hint">Undo removes the people from that file who have not been worked on since: no note, no stage change, no booking. Anyone who has stays, and is listed.</p>
  </section>
</template>
