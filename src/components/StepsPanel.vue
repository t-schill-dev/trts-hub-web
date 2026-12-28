<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
import PortalIcon from './PortalIcon.vue';
import BaseInput from '../ui/BaseInput.vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseTextarea from '../ui/BaseTextarea.vue';
import ConfirmDialog from './ConfirmDialog.vue';
import DragHandle from './DragHandle.vue';
import ProposalFile from './ProposalFile.vue';
import { useDragReorder } from '../lib/dragReorder';
// Steps on the admin client page (Phase 3): status in words, Mark done
// (Mark paid on the deposit), Skip, Edit, Move, Remove, Edit link with the signing tool
// and its monthly counter, document request items, and Move to Project phase.
import { computed, onMounted, ref, watch } from 'vue';
import { scrollToTarget } from '../lib/focusTarget';
import {
  ACTIVITY_LABEL,
  adminApi,
  explain,
  formatDateTime,
  FOR_WHOM_LABEL,
  PROVIDER_LABEL,
  stepBadge,
  STEP_TYPE_LABEL,
  type ClientPage,
  type SigningCounter,
  type SigningProvider,
  type Step,
} from '../lib/adminApi';
import { ApiError } from '../lib/api';
import { site } from '../config/site';
import { LINK_HINT } from '../lib/wizardLinks';
import { useSession } from '../stores/session';
import { adminFiles } from '../lib/filesApi';

const props = defineProps<{ organizationId: string; project: ClientPage['projects'][number]; focus?: string; activity?: ClientPage['activity'] }>();
const emit = defineEmits<{ changed: [] }>();

const session = useSession();
const busy = ref(false);
const notice = ref<{ ok: boolean; text: string } | null>(null);
const counter = ref<SigningCounter | null>(null);
/** Actions already sent from a step, so its button can say so. */
const sent = ref<Record<string, { status: 'open' | 'done' | 'cancelled'; documentId: string | null; fileName: string | null; id: string }>>({});
async function loadActions() {
  try {
    const list = (await adminApi.actions(props.organizationId)).actions;
    const map: typeof sent.value = {};
    for (const a of list) if (a.stepId && (!map[a.stepId] || a.status === 'open')) map[a.stepId] = { status: a.status, documentId: a.documentId ?? null, fileName: a.fileName ?? null, id: a.id };
    sent.value = map;
  } catch {
    sent.value = {};
  }
}
onMounted(loadActions);
const canAskClient = (s: Step) => s.type !== 'info' && s.status === 'open' && s.forWhom !== 'owner' && s.type !== 'acknowledge';
const sendToClient = (s: Step) =>
  // A file sent earlier (an invoice) goes with the new action, so cancelling and resending keeps it.
  run(() => adminApi.sendStepAction(s.id, sent.value[s.id]?.documentId && sent.value[s.id]?.fileName ? sent.value[s.id]!.documentId! : undefined).then(loadActions), `"${s.title}" sent to the client as an action.`);
const cancelAction = (s: Step) =>
  run(() => adminApi.setActionStatus(sent.value[s.id]!.id, 'cancelled').then(loadActions), `The action for "${s.title}" was cancelled. The client no longer sees it. You can send it again.`);

// ---- deposit invoice as a file: upload it to Files and send it as an action in one go
const invoiceHow = ref<Record<string, 'link' | 'file'>>({});
const invoiceUploading = ref('');
const needsInvoiceChoice = (s: Step) =>
  s.linkSlot === 'deposit_invoice' && s.status === 'open' && !s.link && !sent.value[s.id]?.fileName;
async function invoiceFileChosen(s: Step, event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  invoiceUploading.value = s.id;
  const ok = await run(async () => {
    const documentId = await adminFiles(props.organizationId).upload(file, { purpose: 'invoice' }, () => {});
    // An earlier action without a file (sent before the file existed) is replaced by this one.
    const earlier = sent.value[s.id];
    if (earlier?.status === 'open') await adminApi.setActionStatus(earlier.id, 'cancelled');
    await adminApi.sendStepAction(s.id, documentId || undefined);
    await loadActions();
  }, `"${file.name}" was added to Files (Invoices) and sent to the client as an action.`);
  if (ok) delete invoiceHow.value[s.id];
  invoiceUploading.value = '';
}

async function openInvoiceFile(documentId: string) {
  try {
    window.open(await adminFiles(props.organizationId).downloadUrl(documentId), '_blank', 'noopener');
  } catch {
    notice.value = { ok: false, text: PROBLEMS.fileOpenFailedShort };
  }
}
const removeInvoiceFile = (s: Step, documentId: string) =>
  run(async () => {
    // The action that carried this file stops too, so the client is not left with an invoice that has no file.
    const a = sent.value[s.id];
    if (a?.status === 'open' && a.documentId === documentId) await adminApi.setActionStatus(a.id, 'cancelled');
    await adminFiles(props.organizationId).remove!(documentId);
    await loadActions();
  }, `The invoice file for "${s.title}" was removed from Files and the action was cancelled.`);

async function loadCounter() {
  try {
    counter.value = await adminApi.signingCounter(props.organizationId);
  } catch {
    counter.value = null;
  }
}
onMounted(loadCounter);

async function run(action: () => Promise<unknown>, text: string) {
  busy.value = true;
  notice.value = null;
  try {
    await action();
    notice.value = { ok: true, text };
    emit('changed');
    return true;
  } catch (e) {
    notice.value = { ok: false, text: e instanceof ApiError ? explain(e.code, e.field) : explain('unknown') };
    return false;
  } finally {
    busy.value = false;
  }
}

const label = (s: Step) => `"${s.title}"`;
const setStatus = (s: Step, status: 'done' | 'skipped' | 'open') =>
  run(
    () => adminApi.updateStep(s.id, { status }),
    status === 'done' ? `${label(s)} marked done.` : status === 'skipped' ? `${label(s)} skipped.` : `${label(s)} reopened.`,
  );
// ---- move, edit, remove: always possible; something that already happened on the step asks first
const STEP_EVENTS_NOT_HISTORY = new Set(['step_added', 'step_edited', 'step_moved']);
/** The order shown right now. A move shows at once (the row snaps into place) and is saved in the background; fresh data from the page replaces it. */
const localOrder = ref<string[] | null>(null);
const steps = computed(() => {
  const base = props.project.steps;
  if (!localOrder.value || localOrder.value.length !== base.length) return base;
  const byId = new Map(base.map((x) => [x.id, x]));
  const ordered = localOrder.value.map((id) => byId.get(id));
  return ordered.every(Boolean) ? (ordered as Step[]) : base;
});
watch(() => props.project.steps, () => { localOrder.value = null; });
async function moveTo(id: string, toIndex: number) {
  const ids = steps.value.map((x) => x.id);
  const from = ids.indexOf(id);
  if (from < 0 || toIndex < 0 || toIndex >= ids.length || toIndex === from) return;
  const before = localOrder.value;
  ids.splice(from, 1);
  ids.splice(toIndex, 0, id);
  localOrder.value = ids;
  notice.value = null;
  try {
    await adminApi.moveStep(id, { toIndex });
  } catch (e) {
    localOrder.value = before;
    notice.value = { ok: false, text: e instanceof ApiError ? explain(e.code, e.field) : explain('unknown') };
  }
}
const moveStep = (s: Step, direction: 'up' | 'down') => moveTo(s.id, steps.value.findIndex((x) => x.id === s.id) + (direction === 'up' ? -1 : 1));

// Drag and drop: the grip at the left of a row is picked up and dropped on another row. The arrow keys on the grip do the same one place at a time.
const reorder = useDragReorder({ ids: () => steps.value.map((x) => x.id), onMove: moveTo });
/** What already happened on a step, in words, for the warning. Empty means nothing did. */
function happened(s: Step): string[] {
  const out: string[] = [];
  if (s.status === 'done') out.push(s.type === 'info' ? '' : `It was marked done (${formatDateTime(s.completedAt)}).`);
  if (s.status === 'skipped') out.push('It was skipped.');
  const received = s.items.filter((i) => i.status === 'received').length;
  if (received) out.push(`${received} ${received === 1 ? 'document was' : 'documents were'} received.`);
  if (sent.value[s.id]) out.push('It was sent to the client as an action.');
  if (s.clientOpenedAt) out.push('The client opened its link.');
  const events = historyOf(s).filter((a) => !STEP_EVENTS_NOT_HISTORY.has(a.event) && !['step_done', 'step_skipped', 'item_received'].includes(a.event)).length;
  if (events) out.push(`${events} ${events === 1 ? 'event is' : 'events are'} in its history.`);
  return out.filter(Boolean);
}
const hasHistory = (s: Step) => happened(s).length > 0;
const warn = ref<{ kind: 'edit' | 'remove'; step: Step } | null>(null);

const editForm = ref<{ id: string; title: string; body: string; forWhom: Step['forWhom']; dueOn: string; status: Step['status'] } | null>(null);
function beginEdit(s: Step) {
  editForm.value = { id: s.id, title: s.title, body: s.body, forWhom: s.forWhom, dueOn: s.dueAt ? s.dueAt.slice(0, 10) : '', status: s.status };
  shown.value[s.id] = true;
}
const askEdit = (s: Step) => (hasHistory(s) ? (warn.value = { kind: 'edit', step: s }) : beginEdit(s));
async function saveEdit(s: Step) {
  const f = editForm.value!;
  if (!f.title.trim()) {
    notice.value = { ok: false, text: PROBLEMS.typeATitleForThe2 };
    return;
  }
  const ok = await run(
    () => adminApi.updateStep(f.id, { title: f.title.trim(), body: f.body.trim(), forWhom: f.forWhom, dueOn: f.dueOn || null, ...(f.status !== s.status && s.type !== 'info' ? { status: f.status } : {}) }),
    `"${f.title.trim()}" saved.`,
  );
  if (ok) editForm.value = null;
}
async function removeStep(s: Step, force = false) {
  busy.value = true;
  notice.value = null;
  try {
    await adminApi.removeStep(s.id, force);
    warn.value = null;
    notice.value = { ok: true, text: `"${s.title}" was removed.` };
    emit('changed');
  } catch (e) {
    // The page did not know about something that happened (a client comment): ask now.
    if (e instanceof ApiError && e.code === 'step_has_history') warn.value = { kind: 'remove', step: s };
    else notice.value = { ok: false, text: e instanceof ApiError ? explain(e.code, e.field) : explain('unknown') };
  } finally {
    busy.value = false;
  }
}
const askRemove = (s: Step) => (hasHistory(s) ? (warn.value = { kind: 'remove', step: s }) : removeStep(s, false));
function confirmWarning() {
  const w = warn.value!;
  if (w.kind === 'edit') {
    warn.value = null;
    beginEdit(w.step);
  } else removeStep(w.step, true);
}

const doneLabel = (s: Step) => (s.linkSlot === 'deposit_invoice' ? 'Mark paid' : 'Mark done');

function completedText(s: Step) {
  if (s.status !== 'done' || s.type === 'info') return '';
  const when = formatDateTime(s.completedAt);
  if (s.completedByName) return `Confirmed by ${s.completedByName} on ${when}`;
  if (s.completedByOwner) return `Marked done by you on ${when}`;
  return `Done on ${when}`;
}

// ---- edit link
const editing = ref<{ id: string; link: string; provider: SigningProvider | null; agreement: boolean } | null>(null);
function editLink(s: Step) {
  const agreement = s.linkSlot === 'agreement';
  editing.value = {
    id: s.id,
    // A booking step starts with your kickoff call page filled in, the same as in Add client and Start project.
    link: s.link ?? (s.linkSlot === 'kickoff' ? site.kickoffCallUrl : ''),
    provider: agreement ? (s.signingProvider ?? counter.value?.suggested ?? 'pandadoc') : null,
    agreement,
  };
}
async function saveLink() {
  const e = editing.value!;
  const ok = await run(
    () => adminApi.updateStep(e.id, { link: e.link.trim() || null, signingProvider: e.agreement ? e.provider : null }),
    e.link.trim() ? 'Link saved.' : 'Link removed.',
  );
  if (ok) {
    editing.value = null;
    loadCounter();
  }
}

// ---- document request items
const itemDrafts = ref<Record<string, { id?: string; label: string }[]>>({});
function editItems(s: Step) {
  itemDrafts.value[s.id] = s.items.map((i) => ({ id: i.id, label: i.label }));
  if (itemDrafts.value[s.id]!.length === 0) itemDrafts.value[s.id]!.push({ label: '' });
}
async function saveItems(s: Step) {
  const items = itemDrafts.value[s.id]!.map((i) => ({ ...i, label: i.label.trim() })).filter((i) => i.label);
  if (await run(() => adminApi.saveUploadItems(s.id, items), 'Document list saved.')) delete itemDrafts.value[s.id];
}
const markItem = (itemId: string, received: boolean, name: string) =>
  run(() => adminApi.markItemReceived(itemId, received), received ? `"${name}" marked Received.` : `"${name}" is still needed.`);

// ---- phase
/** Done and skipped steps fold to one line, so the open ones are easy to find. */
const closedStep = (s: Step) => s.type !== 'info' && s.status !== 'open';
const currentStepId = computed(() => props.project.steps.find((s) => s.status === 'open' && s.type !== 'info')?.id ?? null);
// Skipped is not done: only Mark done (or Mark paid on an invoice) counts, and a skipped step looks different.
const doneCount = computed(() => props.project.steps.filter((s) => s.status === 'done').length);
const skippedCount = computed(() => props.project.steps.filter((s) => s.status === 'skipped').length);
/** Every step opens and closes by hand and starts closed. */
const shown = ref<Record<string, boolean>>({});
const isShown = (s: Step) => shown.value[s.id] ?? false;
const toggleStep = (s: Step) => { shown.value[s.id] = !isShown(s); };

/** What happened on a step, newest first, from the activity the client page already holds (a step's own events and its documents'). */
const historyOf = (s: Step) => {
  const ids = new Set([s.id, ...s.items.map((i) => i.id)]);
  return (props.activity ?? []).filter((a) => a.targetId !== null && ids.has(a.targetId));
};
const eventText = (a: NonNullable<typeof props.activity>[number]) => {
  const label = ACTIVITY_LABEL[a.event] ?? a.event.replace(/_/g, ' ');
  return typeof a.details.label === 'string' ? `${label}: ${a.details.label}` : label;
};
const filesTo = { name: 'organization-project', params: { id: props.organizationId }, query: { tab: 'files' } };
/** The "Your proposal" step of the default list. The proposal file is shown inside it; the file itself is in the Files tab. */
const isProposalStep = (s: Step) => s.type === 'info' && /proposal/i.test(s.title);
const hasReceivedFile = (s: Step) => s.type === 'upload_request' && s.items.some((i) => i.status === 'received');
onMounted(() => {
  if (props.focus) {
    shown.value[props.focus] = true;
    scrollToTarget(`step-${props.focus}`);
  }
});
const allFinished = computed(() => props.project.steps.every((s) => s.status !== 'open'));
const moveToProject = () => run(() => adminApi.moveToProjectPhase(props.project.id), 'Moved to the Project phase.');

const counterText = computed(() =>
  counter.value?.providers.map((p) => `${PROVIDER_LABEL[p.provider]}: ${p.used} of ${p.limit} used this month`).join('. '),
);
const suggestionText = computed(() => {
  const c = counter.value;
  if (!c) return '';
  if (!c.suggested) return 'Both free allowances are used this month. Upgrade PandaDoc or wait for next month.';
  return c.suggested === 'documenso' ? 'PandaDoc is used up this month: use Documenso for the next agreement.' : '';
});
</script>

<template>
  <div class="steps-fold">
    <h3 id="steps-heading">Onboarding steps <span class="hint">{{ doneCount }} of {{ project.steps.length }} done<template v-if="skippedCount">, {{ skippedCount }} skipped</template></span></h3>
    <p v-if="counter" class="note signing-note" role="note">E-signature allowance. {{ counterText }}. <strong v-if="suggestionText">{{ suggestionText }}</strong></p>
    <p v-if="notice" :class="notice.ok ? 'ok' : 'problem'" :role="notice.ok ? 'status' : 'alert'">{{ notice.text }}</p>

    <p class="hint">Open a step to see or change it.</p>
    <ol class="admin-steps step-rows">
      <li v-for="(s, i) in steps" :id="`step-${s.id}`" :key="s.id" class="admin-step step-row" :class="{ 'is-done': s.status === 'done', 'is-skipped': s.status === 'skipped', 'is-current': s.id === currentStepId, 'is-open': isShown(s), ...reorder.rowClass(i, s.id) }"
        @dragover="reorder.over($event, i)" @drop.prevent="reorder.drop(i)">
        <div class="step-row-top">
          <DragHandle v-if="session.isOwner" :label="s.title" :disabled="busy" @dragstart="reorder.start($event, s.id)" @dragend="reorder.end()" @up="moveStep(s, 'up')" @down="moveStep(s, 'down')" />
          <button type="button" class="step-row-head" :aria-expanded="isShown(s)" :aria-controls="`step-body-${s.id}`" @click="toggleStep(s)">
            <span class="step-check" aria-hidden="true"><PortalIcon v-if="s.status === 'done'" name="check" /><PortalIcon v-else-if="s.status === 'skipped'" name="arrowRight" /></span>
            <span class="step-row-main">
              <strong class="step-row-title">{{ s.title }}</strong>
              <span class="hint">{{ STEP_TYPE_LABEL[s.type] }}, {{ FOR_WHOM_LABEL[s.forWhom] }}</span>
            </span>
            <span class="badge" :class="stepBadge(s).tone === 'plain' ? '' : `tag-${stepBadge(s).tone}`">{{ stepBadge(s).word }}</span>
            <PortalIcon class="step-chevron" :class="{ 'is-open': isShown(s) }" name="chevron" />
          </button>
          <span v-if="session.isOwner" class="step-tools">
            <BaseButton type="button" variant="secondary" class="compact" icon-only icon="pencil" title="Edit" :disabled="busy" @click="askEdit(s)">Edit: {{ s.title }}</BaseButton>
            <BaseButton type="button" variant="secondary" class="compact" icon-only icon="trash" title="Remove" :disabled="busy" @click="askRemove(s)">Remove: {{ s.title }}</BaseButton>
          </span>
        </div>
        <div v-if="isShown(s)" :id="`step-body-${s.id}`" class="step-body">
        <form v-if="editForm?.id === s.id" class="confirm" novalidate @submit.prevent="saveEdit(s)">
          <label :for="`edit-title-${s.id}`">Title</label>
          <BaseInput :id="`edit-title-${s.id}`" v-model="editForm.title" maxlength="200" />
          <label :for="`edit-body-${s.id}`">What the client sees</label>
          <BaseTextarea :id="`edit-body-${s.id}`" v-model="editForm.body" rows="3" maxlength="4000" />
          <div class="two-col">
            <div>
              <label :for="`edit-for-${s.id}`">Who it is for</label>
              <BaseSelect :id="`edit-for-${s.id}`" v-model="editForm.forWhom">
                <option v-for="(label, key) in FOR_WHOM_LABEL" :key="key" :value="key">{{ label }}</option>
              </BaseSelect>
            </div>
            <div>
              <label :for="`edit-due-${s.id}`">Due date (optional)</label>
              <BaseInput :id="`edit-due-${s.id}`" v-model="editForm.dueOn" type="date" />
            </div>
            <div v-if="s.type !== 'info'">
              <label :for="`edit-status-${s.id}`">Status</label>
              <BaseSelect :id="`edit-status-${s.id}`" v-model="editForm.status">
                <option value="open">Open</option>
                <option value="done">{{ doneLabel(s) === 'Mark paid' ? 'Paid' : 'Done' }}</option>
                <option value="skipped">Skipped</option>
              </BaseSelect>
            </div>
          </div>
          <div class="row-actions">
            <BaseButton type="submit" :disabled="busy" icon="check">Save step</BaseButton>
            <BaseButton type="button" variant="secondary" icon="close" @click="editForm = null">Cancel</BaseButton>
          </div>
        </form>
        <p v-if="completedText(s)" class="hint">{{ completedText(s) }}</p>
        <ProposalFile v-if="isProposalStep(s)" :organization-id="organizationId" />

        <div v-if="s.changesRequested && s.status === 'open' && session.isOwner" class="confirm">
          <p><strong>The client asked for changes.</strong> Their note is in <router-link :to="{ name: 'organization-project', params: { id: organizationId }, query: { tab: 'messages' } }">Messages</router-link>. Update what they review, then send it again.</p>
          <BaseButton type="button" :disabled="busy" @click="run(() => adminApi.resubmitStep(s.id), 'Sent for review again.')" icon="send" icon-only :title="`Send for review again: ${s.title}`">Send for review again<span class="sr-only">: {{ s.title }}</span></BaseButton>
        </div>

        <template v-if="s.type === 'external_link' || s.type === 'info' || s.type === 'approval'">
          <p>
            Link: <a v-if="s.link" :href="s.link" target="_blank" rel="noopener noreferrer">{{ s.link }}<span class="sr-only"> (opens in a new tab)</span></a>
            <template v-else-if="s.linkSlot === 'deposit_invoice' && sent[s.id]?.fileName">none (the invoice is a file)</template>
            <template v-else>not added yet</template>
            <template v-if="s.signingProvider"> ({{ PROVIDER_LABEL[s.signingProvider] }}, sent {{ formatDateTime(s.linkSentAt) }})</template>
          </p>
          <p v-if="s.clientOpenedAt && s.status === 'open'" class="hint">The client opened it on {{ formatDateTime(s.clientOpenedAt) }}.</p>
          <form v-if="editing?.id === s.id" class="confirm" novalidate @submit.prevent="saveLink">
            <label :for="`link-${s.id}`">Link (https://)</label>
            <BaseInput :id="`link-${s.id}`" v-model="editing.link" type="url" inputmode="url" />
            <p v-if="s.linkSlot === 'kickoff' && !s.link && editing.link === site.kickoffCallUrl && site.kickoffCallUrl" class="hint">{{ LINK_HINT.kickoff }}</p>
            <fieldset v-if="editing.agreement">
              <legend>Signing tool</legend>
              <label v-for="p in (['pandadoc', 'documenso'] as const)" :key="p" class="radio">
                <input v-model="editing.provider" type="radio" :name="`provider-${s.id}`" :value="p" />
                {{ PROVIDER_LABEL[p] }}<template v-if="counter?.suggested === p"> (suggested)</template>
              </label>
            </fieldset>
            <p v-if="notice && !notice.ok" class="problem" role="alert">{{ notice.text }}</p>
            <div class="row-actions">
              <BaseButton type="submit" :disabled="busy" icon="check">Save link</BaseButton>
              <BaseButton type="button" variant="secondary" @click="editing = null" icon="close">Cancel</BaseButton>
            </div>
          </form>
        </template>

        <template v-if="s.type === 'upload_request'">
          <form v-if="itemDrafts[s.id]" class="confirm" novalidate @submit.prevent="saveItems(s)">
            <p>Documents to ask for, one per line item. Renaming keeps an item's Received status.</p>
            <div v-for="(it, i) in itemDrafts[s.id]" :key="i" class="item-row">
              <label :for="`item-${s.id}-${i}`">Document {{ i + 1 }}</label>
              <BaseInput :id="`item-${s.id}-${i}`" v-model="it.label" maxlength="200" />
              <BaseButton type="button" variant="secondary" @click="itemDrafts[s.id]!.splice(i, 1)" icon="trash">
                Remove<span class="sr-only"> document {{ i + 1 }}</span>
              </BaseButton>
            </div>
            <div class="row-actions">
              <BaseButton type="button" variant="secondary" @click="itemDrafts[s.id]!.push({ label: '' })" icon="plus">Add document</BaseButton>
              <BaseButton type="submit" :disabled="busy" icon="check">Save list</BaseButton>
              <BaseButton type="button" variant="secondary" @click="delete itemDrafts[s.id]" icon="close">Cancel</BaseButton>
            </div>
          </form>
          <template v-else>
            <p v-if="s.items.length === 0">No documents listed yet. The client sees "the documents needed will be listed here".</p>
            <ul v-else class="client-list">
              <li v-for="it in s.items" :key="it.id" class="row-actions">
                <span>{{ it.label }}: <strong>{{ it.status === 'received' ? 'Received' : 'Still needed' }}</strong></span>
                <BaseButton v-if="session.isOwner && it.status !== 'received'" type="button" variant="secondary" :disabled="busy"
                  @click="markItem(it.id, true, it.label)" icon="check">Mark received<span class="sr-only">: {{ it.label }}</span></BaseButton>
                <BaseButton v-else-if="session.isOwner" type="button" variant="link" :disabled="busy"
                  @click="markItem(it.id, false, it.label)">Undo<span class="sr-only">: {{ it.label }} back to still needed</span></BaseButton>
              </li>
            </ul>
          </template>
        </template>

        <p v-if="s.linkSlot === 'deposit_invoice' && sent[s.id]?.fileName" class="row-actions">
          <span>Invoice file: <strong>{{ sent[s.id]!.fileName }}</strong> (in Files, Invoices)</span>
          <BaseButton type="button" variant="secondary" @click="openInvoiceFile(sent[s.id]!.documentId!)" icon="download">Download<span class="sr-only"> {{ sent[s.id]!.fileName }}</span></BaseButton>
          <BaseButton v-if="session.isOwner" type="button" variant="link" :disabled="busy" @click="removeInvoiceFile(s, sent[s.id]!.documentId!)">Remove file<span class="sr-only"> {{ sent[s.id]!.fileName }}</span></BaseButton>
        </p>
        <fieldset v-if="needsInvoiceChoice(s) && session.isOwner" class="invoice-how">
          <legend>How does the client get this invoice?</legend>
          <label class="radio"><input v-model="invoiceHow[s.id]" type="radio" :name="`invoice-how-${s.id}`" value="link" /> A link</label>
          <label class="radio"><input v-model="invoiceHow[s.id]" type="radio" :name="`invoice-how-${s.id}`" value="file" /> A file (for example an ACH form to sign)</label>
          <p v-if="invoiceHow[s.id] === 'link'" class="hint">Use Add link below, then send it as an action.</p>
          <p v-if="invoiceHow[s.id] === 'file'">
            <label class="button-link" :class="{ disabled: busy }">
              <PortalIcon name="upload" /><span>{{ invoiceUploading === s.id ? 'Uploading…' : 'Choose the file to upload and send' }}</span>
              <input class="sr-only" type="file" :disabled="busy" @change="invoiceFileChosen(s, $event)" />
            </label>
          </p>
          <p v-if="invoiceHow[s.id] === 'file'" class="hint">It is added to Files (Invoices) for you and the client, and sent as an action that opens Files.</p>
        </fieldset>
        <div v-if="s.type !== 'info' && session.isOwner" class="row-actions step-actions">
          <template v-if="s.status === 'open'">
            <BaseButton type="button" :disabled="busy" @click="setStatus(s, 'done')">{{ doneLabel(s) }}<span class="sr-only">: {{ s.title }}</span></BaseButton>
            <BaseButton type="button" variant="secondary" :disabled="busy" @click="setStatus(s, 'skipped')" icon="arrowRight">Skip<span class="sr-only">: {{ s.title }}</span></BaseButton>
          </template>
          <BaseButton v-if="(s.type === 'external_link' || s.type === 'approval') && editing?.id !== s.id" type="button" :class="s.link ? 'link push' : 'secondary'" @click="editLink(s)" :icon="s.link ? 'pencil' : 'plus'">
            {{ s.link ? 'Edit link' : 'Add link' }}<span class="sr-only">: {{ s.title }}</span>
          </BaseButton>
          <template v-if="canAskClient(s)">
            <template v-if="sent[s.id]?.status === 'open'">
              <span class="badge">Sent to the client as an action</span>
              <BaseButton type="button" variant="link" :disabled="busy" @click="cancelAction(s)">Cancel action<span class="sr-only">: {{ s.title }}</span></BaseButton>
            </template>
            <BaseButton v-else-if="!needsInvoiceChoice(s)" type="button" variant="secondary" :disabled="busy || (s.type === 'external_link' && !s.link && !sent[s.id]?.fileName)" @click="sendToClient(s)" icon="send" icon-only :title="`Send to client as action: ${s.title}`">
              Send to client as action<span class="sr-only">: {{ s.title }}</span>
            </BaseButton>
          </template>
          <BaseButton v-if="s.type === 'upload_request' && !itemDrafts[s.id]" type="button" :class="s.items.length ? 'link push' : 'secondary'" @click="editItems(s)" :icon="s.items.length ? 'pencil' : 'plus'">
            {{ s.items.length ? 'Edit documents' : 'Add documents' }}<span class="sr-only">: {{ s.title }}</span>
          </BaseButton>
        </div>

        <p v-if="hasReceivedFile(s)" class="row-actions">
          <span>{{ s.items.filter((i) => i.status === 'received').length }} of {{ s.items.length }} documents received.</span>
          <router-link :to="filesTo">Open Files</router-link>
        </p>
        <p v-if="s.linkSlot === 'deposit_invoice' && sent[s.id]?.fileName"><router-link :to="filesTo">Open Files (Invoices)</router-link></p>

        <template v-if="historyOf(s).length">
          <h4 class="step-history-title">What happened</h4>
          <ul class="step-history">
            <li v-for="(a, i) in historyOf(s)" :key="i"><span class="hint">{{ formatDateTime(a.at) }}</span> {{ eventText(a) }}</li>
          </ul>
        </template>

        <p v-if="s.type !== 'info'" class="step-messages">
          <router-link :to="{ name: 'organization-project', params: { id: organizationId }, query: { tab: 'messages' } }">Messages from the client<span class="sr-only"> about {{ s.title }}</span></router-link>
          <span class="hint"> Comments on a step now arrive in Messages.</span>
        </p>
        </div>
      </li>
    </ol>

    <ConfirmDialog :open="!!warn" :title="warn?.kind === 'remove' ? `Remove “${warn.step.title}”?` : `Change “${warn?.step.title}”?`"
      :confirm-label="warn?.kind === 'remove' ? 'Yes, remove it' : 'Yes, change it'" :busy="busy" @confirm="confirmWarning" @cancel="warn = null">
      <p>Something already happened on this step:</p>
      <ul>
        <li v-for="line in warn ? happened(warn.step) : []" :key="line">{{ line }}</li>
        <li v-if="warn && warn.kind === 'remove' && !happened(warn.step).length">A comment or file is attached to it.</li>
      </ul>
      <p v-if="warn?.kind === 'remove'"><strong>Removing it also removes its comments and the document list. Uploaded files stay in Files.</strong></p>
      <p v-else>The client may already have seen it. Your change shows for them right away.</p>
    </ConfirmDialog>

    <div v-if="project.phase === 'onboarding' && session.isOwner" class="note">
      <template v-if="allFinished">
        <p>Every step is done or skipped. Move the project on when you are ready; the client then sees the Project phase.</p>
        <BaseButton type="button" :disabled="busy" @click="moveToProject" icon="arrowRight" title="Move this client from onboarding to the project phase">To Project phase</BaseButton>
      </template>
      <p v-else>When every step is done or skipped, you can move this project to the Project phase here.</p>
    </div>
  </div>
</template>

<style scoped>
/* Steps as rows, like the clients list: a white card per step, a green check when finished, the whole row opens it. */
.step-rows { list-style: none; margin: .75rem 0 0; padding: 0; display: grid; gap: .5rem; }
.step-row.admin-step { background: var(--white); border: 1px solid var(--line); border-radius: var(--radius-panel); padding: 0; }
.step-row-top { display: flex; align-items: center; gap: .5rem; padding-right: 1.25rem; }
.step-row-head { all: unset; box-sizing: border-box; flex: 1; min-width: 0; min-height: 56px; cursor: pointer; display: flex; align-items: center; gap: .875rem; padding: .75rem 0 .75rem 1.25rem; color: var(--navy); }
button.step-row-head:hover:not(:disabled) { background: none; color: var(--navy); }
.step-row-head:focus-visible { outline: 3px solid var(--navy); outline-offset: -3px; border-radius: var(--radius-panel); }
.step-row-main { display: flex; flex-direction: column; gap: .125rem; flex: 1; min-width: 0; }
.step-row-title { font-family: var(--font-serif); font-weight: 600; font-size: var(--text-subtitle); }
.step-row.is-done .step-row-title { color: var(--muted); }
.step-check { flex: none; display: inline-grid; place-content: center; width: 1.75rem; height: 1.75rem; border-radius: 50%; border: 2px solid var(--pebble); background: var(--white); color: var(--white); }
.step-check :deep(.icon) { width: 1rem; height: 1rem; stroke-width: 3; }
.step-row.is-done .step-check { background: var(--done-fg); border-color: var(--done-fg); }
/* Skipped: set aside, not finished. A grey dashed ring with an arrow, never the green check of done or paid. */
.step-row.is-skipped .step-row-title { color: var(--muted); }
.step-row.is-skipped .step-check { border-style: dashed; color: var(--muted); }
.step-row.is-current .step-check { border-color: var(--navy); box-shadow: 0 0 0 3px var(--sea-soft); }
.step-row .badge { border-radius: 999px; padding: 0 .6rem; }
.step-row-head { padding-left: .5rem; }
.step-tools { flex: none; display: inline-flex; gap: .25rem; align-items: center; }
.step-chevron { flex: none; transition: transform var(--motion-fast, .15s) var(--ease-out, ease-out); }
.step-chevron.is-open { transform: rotate(180deg); }
.step-row .step-body { margin: 0; padding: .25rem 1.25rem 1rem calc(1.25rem + 1.75rem + .875rem); border-top: 1px solid var(--row-line); }
@media (max-width: 47.99rem) {
  .step-row-top { flex-wrap: wrap; padding-right: 0; }
  .step-row-head { padding-left: 1rem; padding-right: 1rem; }
  .step-reopen { margin: 0 1rem .75rem; }
  .step-row .step-body { padding: .25rem 1rem 1rem; }
}
@media (prefers-reduced-motion: reduce) { .step-chevron { transition: none; } }
</style>
