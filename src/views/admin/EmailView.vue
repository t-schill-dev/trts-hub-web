<script setup lang="ts">
// Inbox shell (plan: docs/phases/email-steps-and-rules-2026-12-08.md, step 1).
// Layout only: no mailbox is connected, nothing is read or sent, and no
// example mail is shown. Later steps fill the list and the reading pane.
// The sections are the section bar (DESIGN.md, "Section bar"): one box each, with its own address (?tab=).
import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import SectionBar from '../../components/SectionBar.vue';
import PortalIcon from '../../components/PortalIcon.vue';
import DraftsCard from '../../components/DraftsCard.vue';
import { onMounted, ref } from 'vue';
import type { MailAction, MailThreadResponse, MailThreadsResponse, StaffDraft } from '../../contract';
import { adminApi, explain } from '../../lib/adminApi';
import { api, ApiError } from '../../lib/api';
import { useSession } from '../../stores/session';

type Tab = { key: string; label: string; empty: string };
const TABS: Tab[] = [
  { key: 'inbox', label: 'Inbox', empty: 'No mail yet. Incoming mail to your business mailbox will be listed here, each thread linked to its contact.' },
  { key: 'sent', label: 'Sent', empty: 'Nothing sent from the hub yet.' },
  { key: 'starred', label: 'Starred', empty: 'No starred conversations. Press the star beside a conversation to keep it here.' },
  { key: 'trash', label: 'Trash', empty: 'Trash is empty. Deleted conversations wait here (Gmail empties its Trash after 30 days).' },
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
const isMailTab = computed(() => ['inbox', 'sent', 'starred', 'trash'].includes(tab.value));
const threads = ref<MailThreadsResponse | null>(null);
const thread = ref<MailThreadResponse | null>(null);
const mailProblem = ref('');
const syncing = ref(false);
async function loadThreads() {
  if (!isMailTab.value || !session.isOwner) return;
  thread.value = null;
  try {
    threads.value = await adminApi.mailThreads(tab.value as 'inbox' | 'sent' | 'starred' | 'trash');
    mailProblem.value = '';
  } catch (e) {
    threads.value = null;
    mailProblem.value = e instanceof ApiError ? explain(e.code, e.field) : 'The mail list did not load. Please try again.';
  }
}
async function openThread(id: string) {
  try {
    thread.value = await adminApi.mailThread(id);
    // Like Gmail, opening a conversation marks it read.
    if (thread.value.unread && !thread.value.trashed) await act(id, 'read', false);
  } catch (e) {
    mailProblem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That conversation did not open.';
  }
}
function closeThread() {
  thread.value = null;
}
const ACTION_PROBLEM: Record<string, string> = {
  gmail_read_only: 'Gmail has not allowed changes from the hub yet. The Google access needs the "modify" permission.',
  gmail_refused: 'Gmail did not accept that change. Please try again in a minute.',
  not_configured: 'The mailbox is not connected here yet.',
};
// One change to one conversation (star, read, unread, Trash, restore). Gmail is changed first; the list updates here only after it agrees.
async function act(id: string, action: MailAction, show = true) {
  if (show) mailProblem.value = '';
  try {
    await adminApi.mailAction(id, action);
  } catch (e) {
    if (show) mailProblem.value = e instanceof ApiError ? (ACTION_PROBLEM[e.code] ?? explain(e.code, e.field)) : 'That change did not save. Please try again.';
    return;
  }
  const row = threads.value?.items.find((t) => t.id === id);
  if (action === 'star' || action === 'unstar') {
    if (row) row.starred = action === 'star';
    if (thread.value?.id === id) thread.value.starred = action === 'star';
    if (action === 'unstar' && tab.value === 'starred' && threads.value) threads.value.items = threads.value.items.filter((t) => t.id !== id);
  } else if (action === 'read' || action === 'unread') {
    if (row) row.unread = action === 'unread';
    if (thread.value?.id === id) thread.value.unread = action === 'unread';
    if (action === 'unread' && thread.value?.id === id) closeThread();
  } else if (threads.value) {
    // Trash or restore: the conversation leaves this list.
    threads.value.items = threads.value.items.filter((t) => t.id !== id);
    if (thread.value?.id === id) closeThread();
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
// The list shows a time today and a short date before that, like Gmail.
const short = (iso: string) => {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};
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
      <strong>Connected</strong> to {{ mailbox.address || 'your mailbox' }}. Star, read marks and Delete (to Trash) change Gmail too. Nothing is sent.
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
    <div class="panes" :class="{ split: !!thread }">
      <section class="pane list" aria-label="Messages">
        <p v-if="isMailTab && !session.isOwner" class="empty">Mail is private to the owner.</p>
        <template v-else-if="isMailTab && threads?.items.length">
          <div class="toolbar">
            <button v-if="thread" type="button" class="icon" aria-label="Back to the full list" title="Back to the full list" @click="closeThread"><PortalIcon name="arrowLeft" /></button>
            <button v-if="session.isOwner && mailbox?.connected" type="button" class="icon" :disabled="syncing" aria-label="Check for new mail" title="Check for new mail" @click="checkNow"><PortalIcon name="refresh" /></button>
            <span class="count-all">1&ndash;{{ threads.items.length }} of {{ threads.items.length }}</span>
          </div>
          <ul class="threads">
            <li v-for="t in threads.items" :key="t.id" class="row" :class="{ unread: t.unread, open: thread?.id === t.id }">
              <button type="button" class="star" :class="{ on: t.starred }" :aria-pressed="t.starred" :aria-label="t.starred ? 'Remove star' : 'Add star'" @click="act(t.id, t.starred ? 'unstar' : 'star')"><PortalIcon name="star" /></button>
              <button type="button" class="thread" @click="openThread(t.id)">
                <span class="from">{{ sender(t) }}<span v-if="t.messageCount > 1" class="count"> ({{ t.messageCount }})</span></span>
                <span class="what"><span class="subject">{{ t.subject || '(no subject)' }}</span><span class="snippet"> &ndash; {{ t.snippet }}</span></span>
                <span class="date">{{ short(t.lastAt) }}</span>
              </button>
              <span v-if="session.isOwner" class="hover-actions">
                <button type="button" :aria-label="tab === 'trash' ? 'Restore' : 'Delete'" :title="tab === 'trash' ? 'Restore' : 'Delete'" @click="act(t.id, tab === 'trash' ? 'restore' : 'trash')"><PortalIcon :name="tab === 'trash' ? 'undo' : 'trash'" /></button>
                <button type="button" :aria-label="t.unread ? 'Mark read' : 'Mark unread'" :title="t.unread ? 'Mark read' : 'Mark unread'" @click="act(t.id, t.unread ? 'read' : 'unread')"><PortalIcon :name="t.unread ? 'mailOpen' : 'mail'" /></button>
                <button type="button" :aria-label="t.starred ? 'Remove star' : 'Add star'" :title="t.starred ? 'Remove star' : 'Add star'" @click="act(t.id, t.starred ? 'unstar' : 'star')" :class="{ on: t.starred }"><PortalIcon name="star" /></button>
              </span>
            </li>
          </ul>
        </template>
        <p v-else class="empty">{{ emptyText }}</p>
      </section>
      <section v-if="thread || !isMailTab" class="pane reading" aria-label="Reading pane">
        <article v-if="thread">
          <div class="toolbar actions" role="toolbar" aria-label="Conversation actions">
            <button type="button" class="back" @click="closeThread"><PortalIcon name="arrowLeft" /> Back to list</button>
            <template v-if="session.isOwner">
              <button type="button" @click="act(thread.id, thread.starred ? 'unstar' : 'star')"><PortalIcon name="star" :class="{ filled: thread.starred }" /> {{ thread.starred ? 'Remove star' : 'Star' }}</button>
              <button type="button" @click="act(thread.id, 'unread')"><PortalIcon name="mail" /> Mark unread</button>
              <button v-if="thread.trashed" type="button" @click="act(thread.id, 'restore')"><PortalIcon name="undo" /> Restore</button>
              <button v-else type="button" @click="act(thread.id, 'trash')"><PortalIcon name="trash" /> Delete</button>
            </template>
          </div>
          <h2>{{ thread.subject || '(no subject)' }}</h2>
          <section v-for="m in thread.messages" :key="m.id" class="msg">
            <p class="meta">
              <strong>{{ m.fromName || m.fromEmail }}</strong> <span v-if="m.fromName">&lt;{{ m.fromEmail }}&gt;</span>
              <span class="dir">{{ m.direction === 'out' ? 'sent' : 'received' }} {{ when(m.sentAt) }}</span><br />
              To: {{ m.to.join(', ') }}<span v-if="m.cc.length"> &middot; Cc: {{ m.cc.join(', ') }}</span>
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
.panes { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; min-height: 18rem; }
.panes.split { grid-template-columns: minmax(16rem, 24rem) minmax(0, 1fr); }
.pane { background: var(--white); border: 1px solid var(--line); border-radius: var(--radius-card); padding: .5rem; min-width: 0; }
.reading { padding: 1.25rem; overflow: hidden; }
.record, .notice { max-width: 100%; }
.empty { margin: .75rem; opacity: .8; }
.check { margin-left: .75rem; }
.toolbar { display: flex; align-items: center; gap: .5rem; padding: .25rem .5rem .5rem; border-bottom: 1px solid var(--line); margin-bottom: .25rem; }
.toolbar .count-all { margin-left: auto; font-size: .9em; opacity: .75; }
.toolbar.actions { padding-left: 0; margin-bottom: .75rem; flex-wrap: wrap; }
.toolbar.actions button { display: inline-flex; align-items: center; gap: .35rem; }
.icon :deep(svg), .star :deep(svg), .hover-actions :deep(svg), .actions :deep(svg) { width: 1.1rem; height: 1.1rem; }
.star.on :deep(svg), .hover-actions .on :deep(svg), .filled { fill: currentColor; }
.icon { font-size: 1.1rem; line-height: 1; }
.threads { list-style: none; margin: 0; padding: 0; }
.row { position: relative; display: flex; align-items: center; border-bottom: 1px solid var(--line); }
.hover-actions { display: none; position: absolute; right: .35rem; top: 50%; transform: translateY(-50%); gap: .15rem; padding: .1rem .25rem; background: var(--sea-soft); border-radius: var(--radius-button); }
.row:hover .hover-actions, .row:focus-within .hover-actions { display: inline-flex; }
.row:hover .date, .row:focus-within .date { visibility: hidden; }
.hover-actions button { border: 0; background: none; cursor: pointer; font-size: 1rem; line-height: 1; padding: .3rem .4rem; border-radius: var(--radius-button); color: inherit; }
.hover-actions button:hover, .hover-actions button:focus-visible { background: var(--white); }
.row.open { background: var(--sea-soft); }
/* Like Gmail: hover draws a border round the row, it does not tint it. */
.row:hover { outline: 1px solid var(--muted); outline-offset: -1px; z-index: 1; }
.star { border: 0; background: none; cursor: pointer; font-size: 1.15rem; padding: .4rem .5rem; color: inherit; opacity: .55; }
.star.on { color: var(--caution-fg, #8a5a00); opacity: 1; }
.thread { display: grid; grid-template-columns: 12rem 1fr auto; gap: .75rem; align-items: baseline; flex: 1; min-width: 0; text-align: left; padding: .55rem .5rem; border: 0; background: none; cursor: pointer; font: inherit; color: inherit; }
.thread .from, .thread .what { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.row.unread .from, .row.unread .subject, .row.unread .date { font-weight: 700; }
.thread .snippet, .thread .count { opacity: .7; }
.thread .date { font-size: .9em; white-space: nowrap; }
.split .thread { grid-template-columns: 1fr auto; }
.split .thread .what { grid-column: 1 / -1; grid-row: 2; }
.msg { border-top: 1px solid var(--line); padding-top: .75rem; margin-top: .75rem; }
.meta { margin: 0 0 .5rem; font-size: .9em; }
.dir { margin-left: .5rem; opacity: .75; }
.body { white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; margin: 0 0 .5rem; }
@media (max-width: 48rem) { .panes, .panes.split { grid-template-columns: 1fr; min-height: 0; } .panes.split .list { display: none; } .thread { grid-template-columns: 1fr auto; } .thread .what { grid-column: 1 / -1; grid-row: 2; } }
</style>
