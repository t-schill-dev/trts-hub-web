<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
import BaseInput from '../ui/BaseInput.vue';
import BaseButton from '../ui/BaseButton.vue';
// SEND for a proposal: opens the owner's own mail with the draft filled in. The portal
// cannot see whether the email really went out, so it asks afterwards, and only a Yes
// stores the sent date. Attaching the proposal file stays a manual step.
import { ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import { formatDate } from '../lib/format';
import { gmailComposeUrl, mailtoUrl, proposalEmail } from '../lib/proposalEmail';

const props = defineProps<{
  dealId: string;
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

function send() {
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
    <div v-if="!asking" class="row-actions">
      <BaseButton type="button" :class="proposalSentAt ? 'secondary' : ''" @click="send" icon="send">
        {{ proposalSentAt ? 'Send proposal again' : 'Send proposal' }}<span class="sr-only"> to {{ organizationName }} (opens your email in a new tab)</span>
      </BaseButton>
      <BaseButton v-if="proposalSentAt" type="button" variant="secondary" :disabled="busy" @click="mark(false)" icon="undo">Undo</BaseButton>
      <BaseButton v-else type="button" variant="secondary" :disabled="busy" @click="mark(true)" icon="send">Mark sent</BaseButton>
    </div>
    <div v-else class="proposal-ask" role="group" :aria-label="`Did you send the proposal to ${organizationName}?`">
      <p class="row-sub">Attach the proposal in the email. Did you send it?</p>
      <label :for="`ps-${dealId}`">Proposal value ($)</label>
      <BaseInput :id="`ps-${dealId}`" v-model="amount" inputmode="decimal" autocomplete="off" />
      <div class="row-actions">
        <BaseButton type="button" :disabled="busy" @click="mark(true)" icon="send">Yes, sent</BaseButton>
        <BaseButton type="button" variant="secondary" :disabled="busy" @click="asking = false" icon="undo">Not yet</BaseButton>
        <a :href="fallback()" draggable="false">Use my default mail app instead</a>
      </div>
    </div>
    <p v-if="!contactEmail" class="row-sub">No email on file for this contact. Add it in the draft.</p>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  </div>
</template>
