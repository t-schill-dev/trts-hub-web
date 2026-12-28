<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
// Drafts: text written for you from what is in the portal (no AI unless you press a wording button), for you to read,
// edit and send. Send opens the message ready to go from the hub's mailbox (addressed, with the subject and text filled
// in), so nothing has to be copied; after it goes out the draft is marked sent. Laid out like the inbox: the list on the left, the open draft on the right. Nothing here is
// sent or shown to a client until you press Send. The wording buttons ask Claude for a suggestion; a suggestion only replaces the text in
// the editor, and nothing is saved until you press Save.
import { computed, onMounted, ref, watch } from 'vue';
import '../components/mailPanes.css';
import BaseButton from '../ui/BaseButton.vue';
import MailCompose from './MailCompose.vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import type { RefineDraftRequest, StaffDraft } from '../contract';
import { formatDateShort } from '../lib/format';

/** canSend: the hub's mailbox is connected, so Send goes straight from here. Without it Send opens Gmail instead. */
const props = defineProps<{ drafts: StaffDraft[]; busy: string; canEdit: boolean; canSend?: boolean }>();
const emit = defineEmits<{ resolve: [id: string, status: 'sent' | 'discarded']; optOut: [d: StaffDraft]; edited: [id: string, subject: string, body: string] }>();

const KIND: Record<StaffDraft['kind'], string> = { welcome: 'Welcome', weekly_update: 'Weekly update', outreach: 'Outreach' };
// Claude buttons appear only when the API key is set on the server (the hub then switches them on by itself).
const aiOn = ref(false);
onMounted(async () => {
  if (!props.canEdit) return;
  try {
    aiOn.value = (await adminApi.aiStart()).configured;
  } catch {
    aiOn.value = false;
  }
});
const openId = ref<string | null>(null);
const current = computed(() => props.drafts.find((d) => d.id === openId.value) ?? null);
// The editor: a copy of the open draft, so edits and Claude's suggestions stay here until saved.
const subject = ref('');
const text = ref('');
const previous = ref<string | null>(null);
const problem = ref('');
const working = ref(false);
const copied = ref(false);
const custom = ref(false);
const instruction = ref('');
/** Send is open: the compose form replaces the editor, filled in from it. */
const sending = ref(false);
/** Who the draft goes to: the address on the draft, else the main contact, else the people with portal access. */
const recipient = ref('');
async function findRecipient(d: StaffDraft) {
  if (typeof d.details.to === 'string' && d.details.to.trim()) return d.details.to.trim();
  try {
    const r = await adminApi.crmRecord(d.organizationId);
    const main = r.contacts.find((c) => c.isMain && c.email) ?? r.contacts.find((c) => c.email);
    if (main?.email) return main.email;
    return (r.portal?.people ?? []).map((p) => p.email).join(', ');
  } catch {
    return '';
  }
}
watch(
  () => current.value?.id,
  async () => {
    sending.value = false;
    recipient.value = '';
    const d = current.value;
    if (!d) return;
    const to = await findRecipient(d);
    if (current.value?.id === d.id) recipient.value = to;
  },
  { immediate: true },
);
function afterSend() {
  const d = current.value;
  sending.value = false;
  if (d) emit('resolve', d.id, 'sent');
}
watch(
  () => current.value?.id,
  () => {
    subject.value = current.value?.subject ?? '';
    text.value = current.value?.body ?? '';
    previous.value = null;
    problem.value = '';
    custom.value = false;
    instruction.value = '';
    copied.value = false;
  },
  { immediate: true },
);
// If the open draft leaves the list (sent, discarded), show the first one that is left.
watch(() => props.drafts.map((d) => d.id).join(), () => { if (openId.value && !current.value) openId.value = props.drafts[0]?.id ?? null; });
const dirty = computed(() => !!current.value && (subject.value !== current.value.subject || text.value !== current.value.body));

async function copy() {
  try {
    await navigator.clipboard.writeText(`${subject.value ? `Subject: ${subject.value}\n\n` : ''}${text.value}`);
    copied.value = true;
  } catch {
    copied.value = false;
  }
}
// Without the hub's mailbox, a draft opens as a Gmail compose window, addressed and filled in, to send from there.
const gmailLink = computed(() => {
  const d = current.value;
  if (!d) return '';
  const to = recipient.value;
  return `https://mail.google.com/mail/?${new URLSearchParams({ view: 'cm', fs: '1', to, su: subject.value, body: text.value }).toString()}`;
});
const PROBLEM: Record<string, string> = {
  not_configured: 'Claude is not switched on yet: the API key is missing in Cloudflare.',
  ai_unavailable: 'Claude did not answer. Please try again in a minute.',
  ai_refused: 'Claude would not reword this text. Please change it by hand.',
};
async function save() {
  const d = current.value;
  if (!d || !dirty.value) return;
  working.value = true;
  problem.value = '';
  try {
    await adminApi.updateDraft(d.id, { subject: subject.value, body: text.value });
    emit('edited', d.id, subject.value, text.value);
    previous.value = null;
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.saveFailed;
  } finally {
    working.value = false;
  }
}
async function refine(action: RefineDraftRequest['action']) {
  const d = current.value;
  if (!d || working.value) return;
  if (action === 'custom' && !instruction.value.trim()) return;
  working.value = true;
  problem.value = '';
  try {
    const r = await adminApi.refineDraft(d.id, { action, instruction: action === 'custom' ? instruction.value : undefined, body: text.value });
    previous.value = text.value;
    text.value = r.body;
    if (action === 'custom') { custom.value = false; instruction.value = ''; }
  } catch (e) {
    problem.value = e instanceof ApiError ? (PROBLEM[e.code] ?? explain(e.code, e.field)) : 'Claude did not answer. Please try again.';
  } finally {
    working.value = false;
  }
}
function undo() {
  if (previous.value !== null) text.value = previous.value;
  previous.value = null;
}
const WORDING: { action: RefineDraftRequest['action']; label: string; icon: 'shorten' | 'smile' | 'briefcase' | 'lines' | 'eye' }[] = [
  { action: 'shorten', label: 'Shorter', icon: 'shorten' },
  { action: 'warmer', label: 'Warmer', icon: 'smile' },
  { action: 'formal', label: 'More formal', icon: 'briefcase' },
  { action: 'simpler', label: 'Simpler words', icon: 'lines' },
  { action: 'clearer', label: 'Clearer', icon: 'eye' },
];
</script>

<template>
  <section class="panel drafts-card" aria-labelledby="drafts-h">
    <h2 id="drafts-h">Drafts to review</h2>
    <p class="hint">Written for you from what is in the portal. Nothing is sent until you press Send. Edit the text, then press Send: it opens addressed and filled in, ready to go.</p>
    <div class="mp-panes" :class="{ 'has-open': !!current }">
      <section class="mp-pane mp-list-pane" aria-label="Drafts">
        <ul class="mp-list">
          <li v-for="d in drafts" :key="d.id" class="mp-row" :class="{ open: d.id === openId }">
            <button type="button" class="mp-pick" :aria-current="d.id === openId ? 'true' : undefined" @click="openId = d.id">
              <span class="mp-title">{{ d.title }}</span>
              <span class="mp-date">{{ formatDateShort(d.createdAt) }}</span>
              <span class="mp-sub">{{ KIND[d.kind] }} &ndash; {{ d.subject || d.body.slice(0, 60) }}</span>
            </button>
          </li>
        </ul>
      </section>
      <section class="mp-pane mp-reading" aria-label="Draft">
        <article v-if="current">
          <div class="mp-toolbar" role="toolbar" aria-label="Draft actions">
            <BaseButton type="button" variant="secondary" icon-only icon="arrowLeft" class="mp-back" title="Back to the list" @click="openId = null">Back to the list</BaseButton>
            <BaseButton v-if="canEdit && canSend" type="button" icon-only icon="send" :disabled="busy === current.id || sending" title="Send this draft from the hub's mailbox" @click="sending = true">Send</BaseButton>
            <a v-else-if="canEdit" class="button-link icon-only" :href="gmailLink" target="_blank" rel="noopener noreferrer" title="Send from Gmail: opens addressed and filled in"><svg class="icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18v12H3z" /><path d="m3 7 9 6 9-6" /></svg><span class="sr-only">Send from Gmail: {{ current.title }} (opens in a new tab)</span></a>
            <BaseButton type="button" variant="secondary" icon-only icon="copy" :title="copied ? 'Copied' : 'Copy text'" @click="copy">Copy text</BaseButton>
            <a v-if="current.kind === 'outreach' && canSend" class="button-link secondary icon-only" :href="gmailLink" target="_blank" rel="noopener noreferrer" title="Open in Gmail"><svg class="icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18v12H3z" /><path d="m3 7 9 6 9-6" /></svg><span class="sr-only">Open in Gmail for {{ current.title }} (opens in a new tab)</span></a>
            <template v-if="canEdit">
              <BaseButton type="button" icon-only icon="save" :disabled="!dirty || working" title="Save changes" @click="save">Save changes</BaseButton>
              <span class="mp-gap"></span>
              <BaseButton type="button" variant="secondary" icon-only icon="check" :disabled="busy === current.id" title="Mark as sent (when you sent it another way)" @click="emit('resolve', current.id, 'sent')">Sent</BaseButton>
              <BaseButton v-if="current.kind === 'outreach'" type="button" variant="secondary" icon-only icon="ban" :disabled="busy === current.id" title="Do not contact: mark this contact and discard the draft, for someone who asked not to hear from you" @click="emit('optOut', current)">Do not contact</BaseButton>
              <BaseButton type="button" variant="secondary" icon-only icon="trash" :disabled="busy === current.id" title="Discard" @click="emit('resolve', current.id, 'discarded')">Discard</BaseButton>
            </template>
          </div>
          <h3>{{ current.title }}</h3>
          <p class="mp-note">{{ KIND[current.kind] }} for <router-link :to="{ name: 'organization', params: { id: current.organizationId } }">{{ current.organizationName }}</router-link>.</p>
          <p v-if="current.kind === 'outreach' && typeof current.details.fit === 'string'" class="mp-note">Why this lead: {{ current.details.fit }}</p>
          <ul v-if="Array.isArray(current.details.research) && current.details.research.length" class="mp-note"><li v-for="r in (current.details.research as string[])" :key="r">{{ r }}</li></ul>
          <div v-if="canEdit && aiOn" class="mp-toolbar" role="toolbar" aria-label="Reword with Claude">
            <BaseButton v-for="w in WORDING" :key="w.action" type="button" variant="secondary" icon-only :icon="w.icon" :disabled="working" :title="`${w.label} (Claude suggests new wording)`" @click="refine(w.action)">{{ w.label }}</BaseButton>
            <BaseButton type="button" variant="secondary" icon-only icon="sparkles" :disabled="working" :aria-expanded="custom" title="Tell Claude what to change" @click="custom = !custom">Ask for a change</BaseButton>
            <BaseButton v-if="previous !== null" type="button" variant="secondary" icon-only icon="undo" title="Undo Claude's change" @click="undo">Undo</BaseButton>
            <span v-if="working" class="mp-note" role="status">Claude is working&hellip;</span>
          </div>
          <form v-if="custom && canEdit && aiOn" class="mp-toolbar" @submit.prevent="refine('custom')">
            <input v-model="instruction" type="text" maxlength="500" aria-label="What should Claude change?" placeholder="For example: mention the kickoff call" />
            <BaseButton type="submit" icon-only icon="send" :disabled="working || !instruction.trim()" title="Send to Claude">Send to Claude</BaseButton>
          </form>
          <p v-if="canEdit && aiOn" class="mp-note">Wording buttons send this text to Claude, with email addresses and phone numbers hidden. A suggestion changes the text below only; nothing is saved or sent until you press Save and send it yourself.</p>
          <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
          <template v-if="sending && canEdit && canSend">
            <h4 class="send-h">Send this draft</h4>
            <p class="mp-note">Check who it goes to, then press Send. After it goes out, the draft is marked sent.</p>
            <MailCompose :key="current.id" :to="recipient" :subject="subject" :body="text" @sent="afterSend" @close="sending = false" />
          </template>
          <template v-else>
          <div class="mp-field"><label for="draft-subject">Subject</label><input id="draft-subject" v-model="subject" type="text" maxlength="200" :readonly="!canEdit" /></div>
          <div class="mp-field"><label for="draft-text">Message</label><textarea id="draft-text" v-model="text" maxlength="8000" :readonly="!canEdit"></textarea></div>
          </template>
        </article>
        <p v-else class="mp-empty">Select a draft to read it.</p>
      </section>
    </div>
  </section>
</template>

<style scoped>
.send-h { margin: 1rem 0 .25rem; }
</style>
