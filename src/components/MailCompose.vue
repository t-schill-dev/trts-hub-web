<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
// Write a new message or a reply (owner only). Nothing is sent until the owner presses Send; a reply is only a draft until then.
import { computed, onMounted, ref } from 'vue';
import type { MailSignature } from '../contract';
import { sanitizeMailHtml } from '../lib/mailHtml';
import BaseButton from '../ui/BaseButton.vue';
import PortalIcon from './PortalIcon.vue';
import { adminApi } from '../lib/adminApi';
import { ApiError } from '../lib/api';

const props = defineProps<{
  to?: string;
  subject?: string;
  body?: string;
  replyToThreadId?: string;
  /** Stored files sent with the message (the proposal). Shown as chips; one can be taken off before sending. */
  attachments?: { id: string; name: string }[];
  /** This message is the proposal for a deal: once sent, the deal is marked Proposal sent with a record of it. */
  proposalDealId?: string;
}>();
const emit = defineEmits<{ sent: [threadId: string]; close: [] }>();

const to = ref(props.to ?? '');
const cc = ref('');
const showCc = ref(false);
const subject = ref(props.subject ?? '');
const body = ref(props.body ?? '');
const files = ref([...(props.attachments ?? [])]);
// A template can leave [BRACKETS] to fill in by hand; say so before anything is sent.
const unfilled = computed(() => /\[[A-Z][A-Z /:.'\-]{2,}[^\]]*\]/.test(`${subject.value}\n${body.value}`));
// The signature goes under the message when it is sent (Gmail adds none to mail sent from the hub). General is the default.
const signatures = ref<MailSignature[]>([]);
const signature = ref('');
const picked = computed(() => signatures.value.find((x) => x.key === signature.value));
const preview = computed(() => (picked.value ? sanitizeMailHtml(picked.value.html, true).html : ''));
onMounted(async () => {
  try {
    signatures.value = await adminApi.mailSignatures();
    signature.value = signatures.value.some((x) => x.key === 'general') ? 'general' : '';
  } catch {
    signatures.value = [];
  }
});
const busy = ref(false);
const problem = ref('');

const PROBLEM: Record<string, string> = {
  invalid_input: 'Check the addresses (one plain address each, separated by commas), the subject and the message.',
  do_not_contact: 'One of these people is marked Do not contact, so nothing was sent.',
  daily_cap: 'The daily limit for sending from the hub is reached. Try again tomorrow, or send from Gmail.',
  gmail_scope_missing: 'Google has not allowed sending from the hub yet. The "send" permission needs to be added.',
  gmail_refused: 'Gmail did not accept the message. Please try again in a minute.',
  not_configured: PROBLEMS.theMailboxIsNotConnected,
  send_check_unavailable: 'Sending is not ready yet (the safety check is missing). Nothing was sent.',
  attachment_too_large: 'The attached file is too big to email (18 MB at most). Nothing was sent.',
  not_found: 'The attached file is no longer in Files. Add it again, then send.',
  storage_not_configured: 'File storage is not set up here, so the file cannot be attached. Nothing was sent.',
};
const list = (v: string) => v.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
const ready = computed(() => list(to.value).length > 0 && subject.value.trim() !== '' && body.value.trim() !== '');

async function submit() {
  if (!ready.value || busy.value) return;
  busy.value = true;
  problem.value = '';
  try {
    const r = await adminApi.mailSend({ to: list(to.value), cc: list(cc.value), subject: subject.value, body: body.value, replyToThreadId: props.replyToThreadId, signature: signature.value || undefined, ...(files.value.length ? { attachmentIds: files.value.map((f) => f.id) } : {}), ...(props.proposalDealId ? { proposalDealId: props.proposalDealId } : {}) });
    emit('sent', r.threadId);
  } catch (e) {
    problem.value = e instanceof ApiError ? (PROBLEM[e.code] ?? PROBLEMS.thatDidNotSendPlease) : PROBLEMS.thatDidNotSendPlease;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <form class="compose" :aria-label="replyToThreadId ? 'Reply' : 'New message'" @submit.prevent="submit">
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <label class="row"><span class="k">To</span><input v-model="to" type="text" autocomplete="off" aria-label="To" /><button v-if="!showCc" type="button" class="mini" aria-label="Add Cc" title="Add Cc" @click="showCc = true">Cc</button></label>
    <label v-if="showCc" class="row"><span class="k">Cc</span><input v-model="cc" type="text" autocomplete="off" aria-label="Cc" /></label>
    <label v-if="!replyToThreadId" class="row"><span class="k">Subject</span><input v-model="subject" type="text" maxlength="300" aria-label="Subject" /></label>
    <ul v-if="files.length" class="attached" aria-label="Attached files">
      <li v-for="f in files" :key="f.id"><PortalIcon name="paperclip" /><span>{{ f.name }}</span>
        <button type="button" class="mini" :aria-label="`Take ${f.name} off this email`" @click="files = files.filter((x) => x.id !== f.id)">Remove</button></li>
    </ul>
    <p v-if="proposalDealId && !files.length" class="warn" role="note">No proposal file is attached. Add it before you send, or send it without a file.</p>
    <textarea v-model="body" rows="8" maxlength="20000" aria-label="Message" :placeholder="replyToThreadId ? 'Write your reply' : 'Write your message'"></textarea>
    <div v-if="preview" class="sigprev" aria-label="Signature preview" v-html="preview"></div>
    <p v-if="unfilled" class="warn" role="note">Some [BRACKETS] are still in the text. Fill them in before you send.</p>
    <div class="sendbar">
      <BaseButton type="submit" icon-only icon="send" :disabled="!ready || busy" title="Send">Send</BaseButton>
      <BaseButton type="button" variant="secondary" icon-only icon="trash" title="Discard" @click="emit('close')">Discard</BaseButton>
      <label v-if="signatures.length" class="sigpick">Signature
        <select v-model="signature" aria-label="Signature"><option value="">None</option><option v-for="x in signatures" :key="x.key" :value="x.key">{{ x.name }}</option></select>
      </label>
      <span class="hint">Nothing is sent until you press Send.</span>
    </div>

  </form>
</template>

<style scoped>
.compose { display: grid; gap: .5rem; padding: .75rem; border: 1px solid var(--line); border-radius: var(--radius-card); background: var(--white); max-width: 46rem; margin-bottom: 1rem; }
.row { display: flex; align-items: center; gap: .5rem; border-bottom: 1px solid var(--line); margin: 0; }
.row .k { width: 4.5rem; opacity: .7; font-weight: 600; flex: none; }
.row input { flex: 1; border: 0; min-height: 0; margin: 0; padding: .5rem 0; background: transparent; box-shadow: none; }
.compose textarea { display: block; width: 100%; box-sizing: border-box; border: 0; resize: vertical; margin: 0; padding: .5rem 0; background: transparent; font: inherit; min-height: 10rem; box-shadow: none; }
.sendbar { display: flex; align-items: center; gap: .5rem; padding-top: .5rem; border-top: 1px solid var(--line); }
.sendbar button { margin: 0; }
.mini { background: transparent; color: inherit; border: 0; min-height: 0; margin: 0; padding: .25rem .5rem; cursor: pointer; flex: none; font-weight: 600; }
.mini:hover:not(:disabled) { background: var(--hover-tint); color: inherit; }
.hint { margin-left: auto; font-size: .85em; opacity: .7; }
.warn { margin: 0; font-size: .9em; color: var(--waiting-fg); }
.sigprev { border-top: 1px dashed var(--line); padding-top: .75rem; overflow-x: auto; }
.sigpick { display: inline-flex; align-items: center; gap: .5rem; margin: 0; }
.sigpick select { margin: 0; min-height: 0; }
.attached { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: .5rem; }
.attached li { display: inline-flex; align-items: center; gap: .35rem; padding: .25rem .5rem; border: 1px solid var(--line); border-radius: 999px; background: var(--warm-soft); }
</style>
