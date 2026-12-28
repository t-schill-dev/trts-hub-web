<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
import BaseInput from '../ui/BaseInput.vue';
import BaseButton from '../ui/BaseButton.vue';
// SEND for a proposal, in two steps so the file is never forgotten:
//   1. Proposal file: the newest proposal in this client's Files, or upload it here (it then also shows in Files).
//   2. Create draft: an email in the hub with the contact, subject, text and the file attached. Nothing goes out until
//      the owner presses Send; once sent, the deal is marked Proposal sent and the timeline keeps who it went to and
//      which file (API migration 0129).
// When the hub's mailbox is not connected, the old way stays: open Gmail with the text, attach the file by hand, and
// say afterwards whether it went out.
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { api, ApiError } from '../lib/api';
import { adminFiles, type FileRecord } from '../lib/filesApi';
import { formatDate, formatDateTime } from '../lib/format';
import { gmailComposeUrl, mailtoUrl, proposalEmail } from '../lib/proposalEmail';
import MailCompose from './MailCompose.vue';
import PortalIcon from './PortalIcon.vue';

const props = defineProps<{
  dealId: string;
  organizationId: string;
  organizationName: string;
  contactName: string | null;
  contactEmail: string | null;
  proposalSentAt: string | null;
  value?: number | null;
  url?: string | null;
  hideState?: boolean;
}>();
const emit = defineEmits<{ changed: [] }>();

const asking = ref(false);
const amount = ref(props.value === null || props.value === undefined ? '' : String(props.value));
const busy = ref(false);
const problem = ref('');

// ---- step 1: the proposal file
const files = adminFiles(props.organizationId);
const list = ref<FileRecord[]>([]);
const loaded = ref(false);
const progress = ref<number | null>(null);
const picker = ref<HTMLInputElement | null>(null);
/** The newest proposal that is still stored. */
const proposal = computed(() => list.value.filter((f) => f.purpose === 'proposal' && !f.expiredAt).sort((a, b) => (b.addedAt ?? '').localeCompare(a.addedAt ?? ''))[0] ?? null);
async function loadFiles() {
  list.value = await files.list().catch(() => list.value);
  loaded.value = true;
}
async function upload(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  problem.value = '';
  progress.value = 0;
  try {
    await files.upload(file, { purpose: 'proposal' }, (p) => (progress.value = p));
    await loadFiles();
  } catch (err) {
    problem.value = err instanceof ApiError ? explain(err.code, err.field) : 'The file was not added. Please try again.';
  } finally {
    progress.value = null;
  }
}

// ---- step 2: the draft in the hub (or Gmail when the mailbox is not connected)
const mailbox = ref<'checking' | 'connected' | 'off'>('checking');
onMounted(async () => {
  loadFiles();
  try {
    await api('/admin/email/connection');
    mailbox.value = 'connected';
  } catch {
    mailbox.value = 'off';
  }
});
const drafting = ref(false);
const draft = computed(() => proposalEmail({ contactName: props.contactName, organizationName: props.organizationName, noSignOff: true }));
const attached = computed(() => (proposal.value ? [{ id: proposal.value.id, name: proposal.value.name }] : []));
function afterSend() {
  drafting.value = false;
  emit('changed');
}

function openGmail() {
  const { subject, body } = proposalEmail({ contactName: props.contactName, organizationName: props.organizationName });
  window.open(gmailComposeUrl(props.contactEmail, subject, body), '_blank', 'noopener');
  asking.value = true;
}
const fallback = () => {
  const { subject, body } = proposalEmail({ contactName: props.contactName, organizationName: props.organizationName });
  return mailtoUrl(props.contactEmail, subject, body);
};
async function mark(sent: boolean) {
  busy.value = true;
  problem.value = '';
  try {
    if (sent) {
      // the value typed here is saved together with the sent date (the link is kept as it is)
      const n = amount.value.trim() === '' ? null : Number(amount.value.replace(/[$,\s]/g, ''));
      if (n !== null && !Number.isFinite(n)) {
        problem.value = PROBLEMS.typeTheValueAsA;
        return;
      }
      if (n !== (props.value ?? null)) await adminApi.crmSetProposal(props.dealId, n, props.url ?? null);
    }
    await adminApi.crmMarkProposalSent(props.dealId, sent);
    asking.value = false;
    emit('changed');
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.weCouldNotSaveThat;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="proposal-send">
    <p v-if="!hideState" class="row-sub proposal-state">
      <template v-if="proposalSentAt">Proposal sent {{ formatDate(proposalSentAt) }}</template>
      <template v-else>Proposal not sent yet</template>
    </p>

    <ol class="proposal-steps">
      <li :class="{ 'is-done': proposal }">
        <span class="step-head"><PortalIcon :name="proposal ? 'check' : 'paperclip'" /> <strong>1. Proposal file</strong></span>
        <p v-if="!loaded" class="row-sub">Looking for the proposal file…</p>
        <p v-else-if="proposal" class="row-sub">
          {{ proposal.name }}<template v-if="proposal.addedAt">, added {{ formatDateTime(proposal.addedAt) }}</template>
        </p>
        <p v-else class="proposal-warn" role="note">Add the proposal file first. It goes with the email, and the client also finds it in Files.</p>
        <input ref="picker" :id="`pf-${dealId}`" class="sr-only" type="file" tabindex="-1" :aria-label="`Proposal file for ${organizationName}`" accept=".pdf,.doc,.docx,.ppt,.pptx" @change="upload" />
        <BaseButton type="button" :variant="proposal ? 'secondary' : 'primary'" icon="paperclip" :disabled="progress !== null" @click="picker?.click()">
          {{ proposal ? 'Use a different file' : 'Add the proposal file' }}<span class="sr-only"> for {{ organizationName }}</span>
        </BaseButton>
        <p v-if="progress !== null" class="row-sub" role="status">Uploading… {{ Math.round(progress * 100) }}%</p>
      </li>

      <li>
        <span class="step-head"><PortalIcon name="send" /> <strong>2. Email it</strong></span>
        <template v-if="mailbox === 'connected'">
          <p v-if="!drafting" class="row-sub">The draft opens here with the text filled in{{ proposal ? ' and the file attached' : '' }}. Nothing is sent until you press Send.</p>
          <div v-if="!drafting" class="row-actions">
            <BaseButton type="button" :variant="proposal ? 'primary' : 'secondary'" icon="pencil" @click="drafting = true">
              Create draft<span class="sr-only"> of the proposal email to {{ organizationName }}</span>
            </BaseButton>
            <BaseButton v-if="proposalSentAt" type="button" variant="secondary" :disabled="busy" @click="mark(false)" icon="undo">Undo sent</BaseButton>
            <BaseButton v-else type="button" variant="secondary" :disabled="busy" @click="mark(true)" icon="send">I sent it another way</BaseButton>
          </div>
          <MailCompose v-else :to="contactEmail ?? ''" :subject="draft.subject" :body="draft.body" :attachments="attached" :proposal-deal-id="dealId"
            @sent="afterSend" @close="drafting = false" />
        </template>
        <template v-else-if="mailbox === 'off'">
          <div v-if="!asking" class="row-actions">
            <BaseButton type="button" :class="proposalSentAt ? 'secondary' : ''" @click="openGmail" icon="send">
              {{ proposalSentAt ? 'Send proposal again' : 'Send proposal' }}<span class="sr-only"> to {{ organizationName }} (opens your email in a new tab)</span>
            </BaseButton>
            <BaseButton v-if="proposalSentAt" type="button" variant="secondary" :disabled="busy" @click="mark(false)" icon="undo">Undo</BaseButton>
            <BaseButton v-else type="button" variant="secondary" :disabled="busy" @click="mark(true)" icon="send">Mark sent</BaseButton>
          </div>
          <div v-else class="proposal-ask" role="group" :aria-label="`Did you send the proposal to ${organizationName}?`">
            <p class="row-sub">The hub's mailbox is not connected, so attach the proposal in the email yourself. Did you send it?</p>
            <label :for="`ps-${dealId}`">Proposal value ($)</label>
            <BaseInput :id="`ps-${dealId}`" v-model="amount" inputmode="decimal" autocomplete="off" />
            <div class="row-actions">
              <BaseButton type="button" :disabled="busy" @click="mark(true)" icon="send">Yes, sent</BaseButton>
              <BaseButton type="button" variant="secondary" :disabled="busy" @click="asking = false" icon="undo">Not yet</BaseButton>
              <a :href="fallback()" draggable="false">Use my default mail app instead</a>
            </div>
          </div>
        </template>
      </li>
    </ol>
    <p v-if="!contactEmail" class="row-sub">No email on file for this contact. Add it in the draft.</p>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  </div>
</template>

<style scoped>
.proposal-steps { list-style: none; margin: .5rem 0 0; padding: 0; display: grid; gap: .75rem; }
.proposal-steps > li { display: grid; gap: .35rem; justify-items: start; padding: .75rem; border: 1px solid var(--row-line); border-radius: var(--radius-card); }
.proposal-steps > li.is-done { border-color: var(--done-fg); }
.step-head { display: inline-flex; align-items: center; gap: .35rem; }
.proposal-steps :deep(.compose) { justify-self: stretch; margin-bottom: 0; }
.proposal-warn { margin: 0; padding: .5rem .75rem; border-radius: 8px; background: var(--caution-bg); color: var(--caution-fg); }
</style>
