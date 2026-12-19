<script setup lang="ts">
// Inbox shell (plan: docs/phases/email-steps-and-rules-2026-12-08.md, step 1).
// Layout only: no mailbox is connected, nothing is read or sent, and no
// example mail is shown. Later steps fill the list and the reading pane.
// The sections are the section bar (DESIGN.md, "Section bar"): one box each, with its own address (?tab=).
import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import SectionBar from '../../components/SectionBar.vue';
import DraftsCard from '../../components/DraftsCard.vue';
import { onMounted, ref } from 'vue';
import type { MailThreadResponse, MailThreadsResponse, StaffDraft } from '../../contract';
import { adminApi, explain } from '../../lib/adminApi';
import { api, ApiError } from '../../lib/api';
import { useSession } from '../../stores/session';

type Tab = { key: string; label: string; empty: string };
const TABS: Tab[] = [
  { key: 'inbox', label: 'Inbox', empty: 'No mail yet. Incoming mail to your business mailbox will be listed here, each thread linked to its contact.' },
  { key: 'sent', label: 'Sent', empty: 'Nothing sent from the hub yet.' },
  { key: 'drafts', label: 'Drafts', empty: 'No drafts. A reply is always a draft until you press Send.' },
  { key: 'templates', label: 'Templates', empty: 'No templates yet. First contact, follow-up after a call and proposal sent come first.' },
];
const route = useRoute();
const tab = computed(() => TABS.find((t) => t.key === route.query.tab)?.key ?? 'inbox');
const items = TABS.map((t) => ({ key: t.key, label: t.label, to: { name: 'admin-email', query: t.key === 'inbox' ? {} : { tab: t.key } } }));
const session = useSession();
// Drafts the hub wrote for you (welcome after a Won deal, weekly client update, outreach to cold leads): read, edit and send by hand.
const drafts = ref<StaffDraft[]>([]);
const draftBusy = ref('');
const problem = ref('');
async function loadDrafts() {
  try {
    drafts.value = (await adminApi.staffDrafts()).drafts;
  } catch {
    drafts.value = [];
  }
}
// The real link to the mailbox (the API asks Gmail who the mailbox is; it never returns mail).
const mailbox = ref<{ connected: boolean; address: string; reason: string } | null>(null);
async function loadConnection() {
  try {
    const r = (await api('/admin/email/connection')) as { mailbox?: string | null };
    mailbox.value = { connected: true, address: r.mailbox ?? '', reason: '' };
  } catch (e) {
    mailbox.value = { connected: false, address: '', reason: e instanceof ApiError ? e.code : 'unreachable' };
  }
}
// The read-only copy of the mailbox: a list of conversations and the one open on the right. Plain text only; nothing is sent.
const isMailTab = computed(() => tab.value === 'inbox' || tab.value === 'sent');
const threads = ref<MailThreadsResponse | null>(null);
const thread = ref<MailThreadResponse | null>(null);
const mailProblem = ref('');
const syncing = ref(false);
async function loadThreads() {
  if (!isMailTab.value || !session.isOwner) return;
  thread.value = null;
  try {
    threads.value = await adminApi.mailThreads(tab.value as 'inbox' | 'sent');
    mailProblem.value = '';
  } catch (e) {
    threads.value = null;
    mailProblem.value = e instanceof ApiError ? explain(e.code, e.field) : 'The mail list did not load. Please try again.';
  }
}
async function openThread(id: string) {
  try {
    thread.value = await adminApi.mailThread(id);
  } catch (e) {
    mailProblem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That conversation did not open.';
  }
}
async function checkNow() {
  syncing.value = true;
  mailProblem.value = '';
  try {
    await adminApi.mailSync();
  } catch (e) {
    mailProblem.value = e instanceof ApiError && e.code === 'mail_sync_error' ? 'Gmail did not answer. Please try again in a minute.' : 'Checking for new mail failed. The schedule will try again.';
  } finally {
    syncing.value = false;
    await loadThreads();
  }
}
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const sender = (t: { lastFromName: string | null; lastFromEmail: string | null }) => t.lastFromName || t.lastFromEmail || 'Unknown sender';
onMounted(() => {
  loadDrafts();
  loadConnection();
  loadThreads();
});
watch(tab, loadThreads);
async function resolveDraft(id: string, status: 'sent' | 'discarded') {
  draftBusy.value = id;
  try {
    await adminApi.resolveDraft(id, status);
    drafts.value = drafts.value.filter((d) => d.id !== id);
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please try again.';
  } finally {
    draftBusy.value = '';
  }
}
// Someone asked not to hear from you: they are marked do not contact (kept off every list and rule), then the draft goes.
async function optOut(d: StaffDraft) {
  draftBusy.value = d.id;
  try {
    await adminApi.setDoNotContact(d.organizationId, true);
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please try again.';
    draftBusy.value = '';
    return;
  }
  await resolveDraft(d.id, 'discarded');
}
const emptyText = computed(() => (TABS.find((t) => t.key === tab.value) ?? TABS[0]!).empty);
</script>

<template>
  <div class="record">
    <header class="page-head">
      <h1>Email</h1>
    </header>
    <SectionBar :items="items" :current="tab" label="Email sections" />
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <DraftsCard v-if="tab === 'drafts' && drafts.length" :drafts="drafts" :busy="draftBusy" :can-edit="session.isOwner" @resolve="resolveDraft" @opt-out="optOut" />
    <p v-if="mailbox?.connected" class="notice" role="note">
      <strong>Connected</strong> to {{ mailbox.address || 'your mailbox' }}. This is a read-only copy: nothing is sent, deleted or changed in Gmail.
      <span v-if="threads?.lastSyncedAt">Last checked {{ when(threads.lastSyncedAt) }}.</span>
      <span v-if="threads && !threads.backfillDone">Still reading the last 30 days.</span>
      <button v-if="session.isOwner" type="button" class="check" :disabled="syncing" @click="checkNow">{{ syncing ? 'Checking' : 'Check now' }}</button>
    </p>
    <p v-if="mailProblem" class="problem" role="alert">{{ mailProblem }}</p>
    <p v-if="threads?.lastError" class="problem" role="alert">The last mail check failed ({{ threads.lastError }}). It tries again every few minutes.</p>
    <p v-if="mailbox && !mailbox.connected" class="notice" role="note">
      <strong>Not connected.</strong> This is the place for your business mailbox. Nothing is read or sent yet.
      <span class="reason">({{ mailbox.reason }})</span>
    </p>
    <div class="panes">
      <section class="pane list" aria-label="Messages">
        <p v-if="isMailTab && !session.isOwner" class="empty">Mail is private to the owner.</p>
        <ul v-else-if="isMailTab && threads?.items.length" class="threads">
          <li v-for="t in threads.items" :key="t.id">
            <button type="button" class="thread" :class="{ unread: t.unread, open: thread?.id === t.id }" @click="openThread(t.id)">
              <span class="from">{{ sender(t) }}<span v-if="t.messageCount > 1" class="count"> ({{ t.messageCount }})</span></span>
              <span class="subject">{{ t.subject || '(no subject)' }}</span>
              <span class="snippet">{{ t.snippet }}</span>
              <span class="date">{{ when(t.lastAt) }}</span>
            </button>
          </li>
        </ul>
        <p v-else class="empty">{{ emptyText }}</p>
      </section>
      <section class="pane reading" aria-label="Reading pane">
        <article v-if="thread">
          <h2>{{ thread.subject || '(no subject)' }}</h2>
          <section v-for="m in thread.messages" :key="m.id" class="msg">
            <p class="meta">
              <strong>{{ m.fromName || m.fromEmail }}</strong> <span v-if="m.fromName">&lt;{{ m.fromEmail }}&gt;</span>
              <span class="dir">{{ m.direction === 'out' ? 'sent' : 'received' }} {{ when(m.sentAt) }}</span><br />
              To: {{ m.to.join(', ') }}<span v-if="m.cc.length"> · Cc: {{ m.cc.join(', ') }}</span>
            </p>
            <pre class="body">{{ m.body }}</pre>
            <p v-if="m.attachments" class="meta">{{ m.attachments }} attachment{{ m.attachments === 1 ? '' : 's' }}. Open them in Gmail.</p>
          </section>
        </article>
        <p v-else class="empty">Select a thread to read it. The contact, their stage and their notes will sit beside it.</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.notice { margin: 0 0 1rem; padding: .75rem 1rem; background: var(--sea-soft); border-radius: var(--radius-button); }
.panes { display: grid; grid-template-columns: minmax(16rem, 22rem) 1fr; gap: 1rem; min-height: 18rem; }
.pane { background: var(--white); border: 1px solid var(--line); border-radius: var(--radius-card); padding: 1.25rem; }
.empty { margin: 0; opacity: .8; }
.check { margin-left: .75rem; }
.threads { list-style: none; margin: 0; padding: 0; display: grid; gap: .25rem; }
.thread { display: grid; gap: .1rem; width: 100%; text-align: left; padding: .6rem .75rem; border: 1px solid transparent; border-radius: var(--radius-button); background: none; cursor: pointer; font: inherit; color: inherit; }
.thread:hover, .thread.open { background: var(--sea-soft); }
.thread.unread .from, .thread.unread .subject { font-weight: 700; }
.thread .snippet, .thread .date, .thread .count { opacity: .75; font-size: .9em; }
.msg { border-top: 1px solid var(--line); padding-top: .75rem; margin-top: .75rem; }
.meta { margin: 0 0 .5rem; font-size: .9em; }
.dir { margin-left: .5rem; opacity: .75; }
.body { white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; margin: 0 0 .5rem; }
@media (max-width: 48rem) { .panes { grid-template-columns: 1fr; min-height: 0; } }
</style>
