<script setup lang="ts">
import PortalIcon from './PortalIcon.vue';
import BaseInput from '../ui/BaseInput.vue';
import BaseButton from '../ui/BaseButton.vue';
// Steps on the admin client page (Phase 3): status in words, Mark done
// (Mark paid on the deposit), Skip, Reopen, Edit link with the signing tool
// and its monthly counter, document request items, and Move to Project phase.
import { computed, onMounted, ref } from 'vue';
import { scrollToTarget } from '../lib/focusTarget';
import {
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
import CommentThread from './CommentThread.vue';
import { site } from '../config/site';
import { useSession } from '../stores/session';
import { adminFiles } from '../lib/filesApi';

const props = defineProps<{ organizationId: string; project: ClientPage['projects'][number]; focus?: string }>();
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
    notice.value = { ok: false, text: 'The file could not be opened just now. Please try again.' };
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
    link: s.link ?? '',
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
/** The progress line only runs through steps finished in order from the top; a step done out of order keeps its own filled dot. */
const filledIds = computed(() => {
  const ids = new Set<string>();
  for (const s of props.project.steps) {
    if (s.type !== 'info' && s.status === 'open') break;
    ids.add(s.id);
  }
  return ids;
});
const doneCount = computed(() => props.project.steps.filter((s) => s.status !== 'open').length);
const shown = ref<Record<string, boolean>>({});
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
  <details class="steps-fold" :open="!allFinished">
    <summary><h2 id="steps-heading">Onboarding steps <span class="hint">{{ doneCount }} of {{ project.steps.length }} done</span></h2></summary>
    <p v-if="counter" class="note signing-note" role="note">E-signature allowance. {{ counterText }}. <strong v-if="suggestionText">{{ suggestionText }}</strong></p>
    <p v-if="notice" :class="notice.ok ? 'ok' : 'problem'" :role="notice.ok ? 'status' : 'alert'">{{ notice.text }}</p>

    <p class="hint">Open a step to see or change it.</p>
    <ol class="admin-steps timeline">
      <li v-for="s in project.steps" :id="`step-${s.id}`" :key="s.id" class="admin-step" :class="{ 'is-done': s.status !== 'open', 'is-filled': filledIds.has(s.id), 'is-current': s.id === currentStepId }">
        <div class="page-head">
          <h3>
            <BaseButton v-if="closedStep(s)" type="button" class="step-toggle" :aria-expanded="!!shown[s.id]" :aria-controls="`step-body-${s.id}`"
              @click="shown[s.id] = !shown[s.id]">
              <span aria-hidden="true" class="toggle-mark">{{ shown[s.id] ? '▾' : '▸' }}</span>{{ s.title }}
            </BaseButton>
            <template v-else>{{ s.title }}</template>
          </h3>
          <span class="step-head-end">
            <span class="badge" :class="stepBadge(s).tone === 'plain' ? '' : `tag-${stepBadge(s).tone}`">{{ stepBadge(s).word }}</span>
            <BaseButton v-if="closedStep(s) && session.isOwner" type="button" variant="secondary" class="compact" :disabled="busy" @click="setStatus(s, 'open')" icon="undo">Reopen<span class="sr-only">: {{ s.title }}</span></BaseButton>
          </span>
        </div>
        <div v-if="!closedStep(s) || shown[s.id]" :id="`step-body-${s.id}`" class="step-body">
        <p class="hint">{{ STEP_TYPE_LABEL[s.type] }}, {{ FOR_WHOM_LABEL[s.forWhom] }}</p>
        <p v-if="completedText(s)" class="hint">{{ completedText(s) }}</p>

        <template v-if="s.type === 'external_link'">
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
          <BaseButton v-if="session.isOwner" type="button" variant="link" :disabled="busy" @click="removeInvoiceFile(s, sent[s.id]!.documentId!)">Remove<span class="sr-only"> {{ sent[s.id]!.fileName }}</span></BaseButton>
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
          <BaseButton v-else type="button" variant="secondary" :disabled="busy" @click="setStatus(s, 'open')" icon="undo">Reopen<span class="sr-only">: {{ s.title }}</span></BaseButton>
          <BaseButton v-if="s.type === 'external_link' && editing?.id !== s.id" type="button" :class="s.link ? 'link push' : 'secondary'" @click="editLink(s)" :icon="s.link ? 'pencil' : 'plus'">
            {{ s.link ? 'Edit link' : 'Add link' }}<span class="sr-only">: {{ s.title }}</span>
          </BaseButton>
          <template v-if="canAskClient(s)">
            <template v-if="sent[s.id]?.status === 'open'">
              <span class="badge">Sent to the client as an action</span>
              <BaseButton type="button" variant="link" :disabled="busy" @click="cancelAction(s)">Cancel action<span class="sr-only">: {{ s.title }}</span></BaseButton>
            </template>
            <BaseButton v-else-if="!needsInvoiceChoice(s)" type="button" variant="secondary" :disabled="busy || (s.type === 'external_link' && !s.link && !sent[s.id]?.fileName)" @click="sendToClient(s)" icon="send">
              Send to client as action<span class="sr-only">: {{ s.title }}</span>
            </BaseButton>
          </template>
          <BaseButton v-if="s.type === 'upload_request' && !itemDrafts[s.id]" type="button" :class="s.items.length ? 'link push' : 'secondary'" @click="editItems(s)" :icon="s.items.length ? 'pencil' : 'plus'">
            {{ s.items.length ? 'Edit documents' : 'Add documents' }}<span class="sr-only">: {{ s.title }}</span>
          </BaseButton>
        </div>

        <CommentThread
          v-if="s.type !== 'info'"
          :step-title="s.title"
          :owner-mode="true"
          :owner-name="site.ownerFirstName"
          :load="() => adminApi.stepComments(s.id)"
          :post="(text: string) => adminApi.addStepComment(s.id, text)"
          :set-enabled="(on: boolean) => adminApi.setStepComments(s.id, on)"
        />
        </div>
      </li>
    </ol>

    <div v-if="project.phase === 'onboarding' && session.isOwner" class="note">
      <template v-if="allFinished">
        <p>Every step is done or skipped. Move the project on when you are ready; the client then sees the Project phase.</p>
        <BaseButton type="button" :disabled="busy" @click="moveToProject" icon="arrowRight" title="Move this client from onboarding to the project phase">To Project phase</BaseButton>
      </template>
      <p v-else>When every step is done or skipped, you can move this project to the Project phase here.</p>
    </div>
  </details>
</template>
