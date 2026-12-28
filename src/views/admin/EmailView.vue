<script setup lang="ts">
import { PROBLEMS } from '../../copy/problems';
// Inbox shell (plan: docs/phases/email-steps-and-rules-2026-12-08.md, step 1).
// Layout only: no mailbox is connected, nothing is read or sent, and no
// example mail is shown. Later steps fill the list and the reading pane.
// The sections are the section bar (DESIGN.md, "Section bar"): one box each, with its own address (?tab=).
import { computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PortalIcon from '../../components/PortalIcon.vue';
import MailCompose from '../../components/MailCompose.vue';
import MailLeads from '../../components/MailLeads.vue';
import MailTemplates from '../../components/MailTemplates.vue';
import MailHtml from '../../components/MailHtml.vue';
import BaseButton from '../../ui/BaseButton.vue';
import { useTeamUnread } from '../../stores/teamUnread';
import DraftsCard from '../../components/DraftsCard.vue';
import JobFlagsCard from '../../components/JobFlagsCard.vue';
import { onMounted, ref } from 'vue';
import { healthResponse } from '../../contract';
import type { JobFlag, MailAction, MailThreadResponse, MailThreadsResponse, StaffDraft } from '../../contract';
import { adminApi, explain } from '../../lib/adminApi';
import { api, ApiError } from '../../lib/api';
import { useSession } from '../../stores/session';
const session = useSession();

type MailRuleRow = { id: string; name: string; field: 'from' | 'subject'; value: string; labelId: string | null; star: boolean; markRead: boolean; skipInbox: boolean; enabled: boolean };
type Tab = { key: string; label: string; empty: string };
const BASE_TABS: Tab[] = [
  { key: 'inbox', label: 'Inbox', empty: 'No mail yet. Incoming mail to your business mailbox will be listed here, each thread linked to its contact.' },
  { key: 'sent', label: 'Sent', empty: 'Nothing sent from the hub yet.' },
  { key: 'starred', label: 'Starred', empty: 'No starred conversations. Press the star beside a conversation to keep it here.' },
  { key: 'trash', label: 'Trash', empty: 'Trash is empty. Deleted conversations wait here (Gmail empties its Trash after 30 days).' },
  { key: 'drafts', label: 'Drafts', empty: 'No drafts. A reply is always a draft until you press Send.' },
  { key: 'templates', label: 'Templates', empty: 'No templates yet. First contact, follow-up after a call and proposal sent come first.' },
];
// Folders are Gmail labels: each one is a tab of its own, and the last tab manages folders and filters.
const labels = ref<{ id: string; name: string }[]>([]);
const TABS = computed<Tab[]>(() => [
  ...BASE_TABS.slice(0, 4),
  ...labels.value.map((l) => ({ key: `label:${l.id}`, label: l.name, empty: 'Nothing in this folder yet. Open a conversation and use Add to folder.' })),
  ...BASE_TABS.slice(4),
  ...(session.isOwner ? [{ key: 'leads', label: 'Leads', empty: '' }, { key: 'rules', label: 'Filters', empty: '' }] : []),
]);
const route = useRoute();
const router = useRouter();
const tab = computed(() => TABS.value.find((t) => t.key === route.query.tab)?.key ?? 'inbox');
const tabTo = (key: string) => ({ name: 'admin-email', query: key === 'inbox' ? {} : { tab: key } });
// The left menu, like Gmail: the mail lists first, then Labels (folders) with a plus, then Filters.
const MENU: { key: string; label: string; icon: 'mail' | 'star' | 'send' | 'pencil' | 'trash' | 'list' }[] = [
  { key: 'inbox', label: 'Inbox', icon: 'mail' },
  { key: 'starred', label: 'Starred', icon: 'star' },
  { key: 'sent', label: 'Sent', icon: 'send' },
  { key: 'drafts', label: 'Drafts', icon: 'pencil' },
  { key: 'trash', label: 'Trash', icon: 'trash' },
  { key: 'templates', label: 'Templates', icon: 'list' },
];
const addingFolder = ref(false);
async function submitFolder() {
  await addFolder();
  if (!newFolder.value) addingFolder.value = false;
}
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
// Owner switch: connect or disconnect the hub's use of the mailbox. Off pauses reading, sending and changes; nothing is deleted.
const connBusy = ref(false);
const connProblem = ref('');
const switchOn = computed(() => !!mailbox.value && mailbox.value.reason !== 'paused' && mailbox.value.reason !== 'not_configured');
const switchLocked = computed(() => mailbox.value?.reason === 'not_configured');
// On QA the mailbox can be the real business mailbox, so switching it on asks first. It is off again after every sign-out.
const environment = ref<string | null>(null);
async function loadEnvironment() {
  try {
    environment.value = (await api('/health', {}, healthResponse)).environment;
  } catch {
    environment.value = null;
  }
}
async function setConnection(ev: Event) {
  const box = ev.target as HTMLInputElement;
  const enabled = box.checked;
  if (enabled && environment.value !== null && environment.value !== 'prod'
    && !window.confirm('Warning: this is the QA environment.\n\nSwitching the mailbox on connects QA to the real business mailbox. Real mail and contacts will be copied into the QA database, and Send and the mail actions act on the real mailbox.\n\nThe switch turns itself off again when you sign out.\n\nSwitch it on?')) {
    box.checked = false;
    return;
  }
  connBusy.value = true; connProblem.value = '';
  try {
    await api('/admin/email/connection', { method: 'POST', body: { enabled } });
    await loadConnection();
    if (enabled && mailbox.value?.connected) loadThreads();
  } catch (e) {
    connProblem.value = e instanceof ApiError && e.code === 'forbidden' ? 'Only the owner can change the mail connection.' : 'The mail connection did not change. Please try again.';
    await loadConnection();
  } finally {
    connBusy.value = false;
  }
}
// The read-only copy of the mailbox: a list of conversations and the one open on the right. Plain text only; nothing is sent.
const isMailTab = computed(() => ['inbox', 'sent', 'starred', 'trash'].includes(tab.value) || tab.value.startsWith('label:'));
const threads = ref<MailThreadsResponse | null>(null);
const thread = ref<MailThreadResponse | null>(null);
const mailProblem = ref('');
const syncing = ref(false);
async function loadThreads() {
  if (!isMailTab.value || !session.isOwner) return;
  thread.value = null;
  try {
    threads.value = await adminApi.mailThreads(tab.value);
    mailProblem.value = '';
  } catch (e) {
    threads.value = null;
    mailProblem.value = e instanceof ApiError ? explain(e.code, e.field) : 'The mail list did not load. Please try again.';
  }
}
// The HTML of the open conversation, read live from Gmail (never stored). If it cannot be read, the plain text stays.
const htmlById = ref<Record<string, string>>({});
async function loadHtml(id: string) {
  htmlById.value = {};
  htmlFailed.value = false;
  try {
    const r = await adminApi.mailThreadHtml(id);
    if (thread.value?.id !== id) return;
    htmlById.value = Object.fromEntries(r.messages.filter((m) => m.html).map((m) => [m.id, m.html as string]));
  } catch {
    if (thread.value?.id !== id) return;
    htmlById.value = {};
    htmlFailed.value = true;
  }
}
const htmlFailed = ref(false);
// Plain-text mail: web addresses become links, so they work even when the formatted version cannot be loaded.
const URL_RE = /(https?:\/\/[^\s<>"')\]]+)/g;
function plainParts(text: string): { text: string; href?: string }[] {
  return text.split(URL_RE).filter(Boolean).map((t) => (/^https?:\/\//.test(t) ? { text: t, href: t.replace(/[.,;:!?]+$/, '') } : { text: t }));
}
// The left menu folds away while a conversation is open, to give the reading pane room; a button brings it back.
const navHidden = ref(true);
async function openThread(id: string) {
  try {
    thread.value = await adminApi.mailThread(id);
    navHidden.value = true;
    void loadHtml(id);
    // Like Gmail, opening a conversation marks it read: the list shows regular type at once, and Gmail is told in the background.
    if (thread.value.unread && !thread.value.trashed) await markRead(id);
  } catch (e) {
    mailProblem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That conversation did not open.';
  }
}
// Compose and reply (owner only): a draft the owner reads and sends.
const composing = ref(false);
const seed = ref<{ subject: string; body: string }>({ subject: '', body: '' });
function startCompose(subject = '', body = '') {
  seed.value = { subject, body };
  composing.value = true;
}
function useTemplate(subject: string, body: string) {
  startCompose(subject, body);
  void router?.push(tabTo('inbox'));
}
const replying = ref(false);
const replyTo = computed(() => {
  const ms = thread.value?.messages ?? [];
  const last = [...ms].reverse().find((m) => m.direction === 'in') ?? ms[ms.length - 1];
  if (!last) return '';
  return last.direction === 'in' ? last.fromEmail : (last.to[0] ?? '');
});
const replySubject = computed(() => (/^re:/i.test(thread.value?.subject ?? '') ? thread.value!.subject : `Re: ${thread.value?.subject ?? ''}`));
async function afterSend(id: string) {
  composing.value = false;
  replying.value = false;
  await loadThreads();
  void id;
}
function closeThread() {
  replying.value = false;
  thread.value = null;
}
// Folders (Gmail labels) and filters (hub rules on new mail).
const rules = ref<MailRuleRow[]>([]);
const newFolder = ref('');
const folderBusy = ref(false);
async function loadLabels() {
  if (!session.isOwner) return;
  try {
    labels.value = await adminApi.mailLabels();
  } catch {
    labels.value = [];
  }
}
async function loadRules() {
  if (!session.isOwner) return;
  try {
    rules.value = await adminApi.mailRules();
  } catch {
    rules.value = [];
  }
}
async function addFolder() {
  const name = newFolder.value.trim();
  if (!name) return;
  folderBusy.value = true;
  mailProblem.value = '';
  try {
    await adminApi.mailCreateLabel(name);
    newFolder.value = '';
    await loadLabels();
  } catch (e) {
    mailProblem.value = e instanceof ApiError ? (ACTION_PROBLEM[e.code] ?? explain(e.code, e.field)) : 'The folder was not made. Please try again.';
  } finally {
    folderBusy.value = false;
  }
}
async function removeFolder(id: string) {
  mailProblem.value = '';
  try {
    await adminApi.mailDeleteLabel(id);
    await Promise.all([loadLabels(), loadRules()]);
  } catch (e) {
    mailProblem.value = e instanceof ApiError ? explain(e.code, e.field) : 'The folder was not removed. Please try again.';
  }
}
const blank = () => ({ field: 'from' as 'from' | 'subject', value: '', labelId: '', star: false, markRead: false, skipInbox: false });
const draft = ref(blank());
const ruleNeedsAction = computed(() => !draft.value.labelId && !draft.value.star && !draft.value.markRead && !draft.value.skipInbox);
async function saveRule() {
  if (!draft.value.value.trim() || ruleNeedsAction.value) return;
  mailProblem.value = '';
  try {
    await adminApi.mailSaveRule({ ...draft.value, labelId: draft.value.labelId || null });
    draft.value = blank();
    await loadRules();
  } catch (e) {
    mailProblem.value = e instanceof ApiError ? explain(e.code, e.field) : 'The filter was not saved. Please try again.';
  }
}
async function removeRule(id: string) {
  try {
    await adminApi.mailDeleteRule(id);
    await loadRules();
  } catch (e) {
    mailProblem.value = e instanceof ApiError ? explain(e.code, e.field) : 'The filter was not removed. Please try again.';
  }
}
const folderName = (id: string | null) => labels.value.find((l) => l.id === id)?.name ?? '';
const ruleText = (r: MailRuleRow) =>
  `If the ${r.field === 'from' ? 'sender' : 'subject'} contains "${r.value}": ${[
    r.labelId ? `put it in ${folderName(r.labelId) || 'a folder'}` : '',
    r.star ? 'star it' : '',
    r.markRead ? 'mark it read' : '',
    r.skipInbox ? 'skip the inbox' : '',
  ]
    .filter(Boolean)
    .join(', ')}.`;
// Put the open conversation in a folder or take it out.
async function setFolder(labelId: string, on: boolean) {
  if (!thread.value || !labelId) return;
  mailProblem.value = '';
  try {
    await adminApi.mailThreadLabel(thread.value.id, labelId, on);
    thread.value.labels = on ? [...thread.value.labels, labelId] : thread.value.labels.filter((x) => x !== labelId);
    if (!on && tab.value === `label:${labelId}` && threads.value) {
      threads.value.items = threads.value.items.filter((t) => t.id !== thread.value?.id);
      closeThread();
    }
  } catch (e) {
    mailProblem.value = e instanceof ApiError ? (ACTION_PROBLEM[e.code] ?? explain(e.code, e.field)) : PROBLEMS.thatChangeDidNotSave;
  }
}
const addable = computed(() => labels.value.filter((l) => !thread.value?.labels.includes(l.id)));
const ACTION_PROBLEM: Record<string, string> = {
  label_exists: 'Gmail already has a folder with that name.',
  gmail_read_only: 'Gmail has not allowed changes from the hub yet. The Google access needs the "modify" permission.',
  gmail_refused: 'Gmail did not accept that change. Please try again in a minute.',
  not_configured: PROBLEMS.theMailboxIsNotConnected,
};
// Opening marks the conversation read. The list changes at once; if Gmail refuses, it goes back to bold and says why.
async function markRead(id: string) {
  const row = threads.value?.items.find((t) => t.id === id);
  if (row) row.unread = false;
  if (thread.value?.id === id) thread.value.unread = false;
  try {
    await adminApi.mailAction(id, 'read');
    void menuCount.refreshEmail();
  } catch (e) {
    if (row) row.unread = true;
    if (thread.value?.id === id) thread.value.unread = true;
    mailProblem.value = e instanceof ApiError ? (ACTION_PROBLEM[e.code] ?? explain(e.code, e.field)) : 'This conversation could not be marked as read. Please try again.';
  }
}
// One change to one conversation (star, read, unread, Trash, restore). Gmail is changed first; the list updates here only after it agrees.
const menuCount = useTeamUnread();
async function act(id: string, action: MailAction, show = true) {
  if (show) mailProblem.value = '';
  try {
    await adminApi.mailAction(id, action);
  } catch (e) {
    if (show) mailProblem.value = e instanceof ApiError ? (ACTION_PROBLEM[e.code] ?? explain(e.code, e.field)) : PROBLEMS.thatChangeDidNotSave;
    return;
  }
  void menuCount.refreshEmail();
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
// Bulk select: tick conversations on the left, then Delete (or Restore in Trash) all of them. Each one goes to Gmail first.
const selected = ref<string[]>([]);
const bulkBusy = ref(false);
const allTicked = computed(() => !!threads.value?.items.length && selected.value.length === threads.value.items.length);
const someTicked = computed(() => selected.value.length > 0 && !allTicked.value);
function toggleAll(on: boolean) {
  selected.value = on && threads.value ? threads.value.items.map((t) => t.id) : [];
}
async function bulkTrash() {
  const action: MailAction = tab.value === 'trash' ? 'restore' : 'trash';
  bulkBusy.value = true;
  mailProblem.value = '';
  const ids = [...selected.value];
  let failed = 0;
  for (const id of ids) {
    const before = threads.value?.items.length ?? 0;
    await act(id, action, false);
    if ((threads.value?.items.length ?? 0) === before) failed += 1;
  }
  selected.value = selected.value.filter((id) => threads.value?.items.some((t) => t.id === id));
  if (failed) mailProblem.value = `${failed} of ${ids.length} conversations could not be changed. They are still ticked; please try again.`;
  bulkBusy.value = false;
}
watch([tab, threads], () => {
  selected.value = selected.value.filter((id) => threads.value?.items.some((t) => t.id === id));
});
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
// The mail sync job's flag ("Not running" or "Failed") shows here, not on Today.
const mailFlags = ref<JobFlag[]>([]);
const mailFlagBusy = ref('');
const onlyMail = (f: JobFlag[]) => f.filter((x) => x.job === 'mail_sync');
onMounted(async () => {
  try {
    mailFlags.value = onlyMail((await adminApi.jobFlags()).flags);
  } catch {
    mailFlags.value = [];
  }
});
async function ackMailFlag(job: string) {
  mailFlagBusy.value = job;
  try {
    mailFlags.value = onlyMail((await adminApi.ackJobFlag(job)).flags);
  } catch {
    // Left as it is: the flag stays until it saves.
  } finally {
    mailFlagBusy.value = '';
  }
}
onMounted(() => {
  loadLabels();
  loadRules();
  loadDrafts();
  loadConnection();
  loadEnvironment();
  loadThreads();
});
watch(tab, loadThreads);
/** Keeps the Drafts panel (and its "was sent" line) up after the last draft goes. */
const draftSent = ref(false);
function draftEdited(id: string, subject: string, body: string) {
  drafts.value = drafts.value.map((d) => (d.id === id ? { ...d, subject, body } : d));
}
async function resolveDraft(id: string, status: 'sent' | 'discarded') {
  draftBusy.value = id;
  try {
    await adminApi.resolveDraft(id, status);
    drafts.value = drafts.value.filter((d) => d.id !== id);
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.saveFailed;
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
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.saveFailed;
    draftBusy.value = '';
    return;
  }
  await resolveDraft(d.id, 'discarded');
}
const emptyText = computed(() => (TABS.value.find((t) => t.key === tab.value) ?? TABS.value[0]!).empty);
</script>

<template>
  <div class="record">
    <header class="page-head">
      <BaseButton type="button" variant="secondary" icon-only icon="menu" class="nav-toggle" :title="navHidden ? 'Keep the mail menu open' : 'Shrink the mail menu'" :aria-expanded="!navHidden" @click="navHidden = !navHidden">{{ navHidden ? 'Keep the mail menu open' : 'Shrink the mail menu' }}</BaseButton>
      <h1>Email</h1>
      <BaseButton v-if="session.isOwner" type="button" icon-only icon="pencil" class="compose-btn" :disabled="!mailbox?.connected" :title="mailbox?.connected ? 'New message' : 'Connect the mailbox to write a message'" @click="composing ? (composing = false) : startCompose()">New message</BaseButton>
    </header>
    <div v-if="session.isOwner && mailbox" class="conn-row">
      <label class="switch-row" for="mail-conn">
        <input id="mail-conn" type="checkbox" role="switch" :checked="switchOn" :disabled="connBusy || switchLocked" @change="setConnection" />
        <span>Mailbox connection</span>
        <span class="switch-state" :class="{ 'is-on': mailbox.connected }">{{ mailbox.connected ? 'Connected' : switchOn ? 'Not reachable' : 'Off' }}</span>
      </label>
      <span v-if="mailbox.connected && mailbox.address" class="conn-hint">{{ mailbox.address }}</span>
      <span v-else-if="switchLocked" class="conn-hint">No Google sign-in is set up on this environment yet, so there is nothing to connect.</span>
      <span v-else-if="mailbox.reason === 'paused'" class="conn-hint">Turned off. Turn it on to read, send and change mail again.</span>
      <span v-if="connProblem" class="conn-hint" role="alert">{{ connProblem }}</span>
    </div>
    <p v-if="mailbox && !mailbox.connected" class="notice" role="note">
      <strong>Mail is not connected here.</strong> New message, Send and Use template are switched off until it is.
      <span class="reason">({{ mailbox.reason }})</span>
    </p>
    <JobFlagsCard v-if="mailFlags.length" :flags="mailFlags" :busy="mailFlagBusy" @ack="ackMailFlag" />
    <div class="shell" :class="{ folded: navHidden }">
    <nav class="mailnav" :class="{ rail: navHidden }" aria-label="Email sections">
      <div class="navin">
      <ul>
        <li v-for="m in MENU" :key="m.key">
          <router-link :to="tabTo(m.key)" class="item" :class="{ on: tab === m.key }" :aria-current="tab === m.key ? 'page' : undefined">
            <PortalIcon :name="m.icon" /><span class="lbl">{{ m.label }}</span>
            <span v-if="m.key === 'inbox' && menuCount.emailTotal" class="num">{{ menuCount.emailTotal }}<span class="sr-only"> unread</span></span>
          </router-link>
        </li>
        <li v-if="session.isOwner">
          <router-link :to="tabTo('leads')" class="item" :class="{ on: tab === 'leads' }" :aria-current="tab === 'leads' ? 'page' : undefined">
            <PortalIcon name="flag" /><span class="lbl">Leads</span>
            <span v-if="menuCount.leadsTotal" class="num">{{ menuCount.leadsTotal }}<span class="sr-only"> waiting</span></span>
          </router-link>
        </li>
      </ul>
      <template v-if="session.isOwner">
        <div class="group"><span>Labels</span><button type="button" class="mini" aria-label="New folder" title="New folder" @click="addingFolder = !addingFolder"><PortalIcon name="plus" /></button></div>
        <form v-if="addingFolder" class="newfolder" @submit.prevent="submitFolder">
          <input v-model="newFolder" maxlength="60" aria-label="New folder name" placeholder="Folder name" />
        </form>
        <ul>
          <li v-for="l in labels" :key="l.id" class="labelrow">
            <router-link :to="tabTo(`label:${l.id}`)" class="item" :class="{ on: tab === `label:${l.id}` }" :aria-current="tab === `label:${l.id}` ? 'page' : undefined">
              <PortalIcon name="folder" /><span class="lbl">{{ l.name }}</span>
            </router-link>
            <button type="button" class="mini x" :aria-label="`Remove folder ${l.name}`" :title="`Remove folder ${l.name}`" @click="removeFolder(l.id)"><PortalIcon name="close" /></button>
          </li>
          <li>
            <router-link :to="tabTo('rules')" class="item" :class="{ on: tab === 'rules' }" :aria-current="tab === 'rules' ? 'page' : undefined"><PortalIcon name="sliders" /><span class="lbl">Filters</span></router-link>
          </li>
        </ul>
      </template>
      </div>
    </nav>
    <div class="main">
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <MailCompose v-if="composing" :key="`${seed.subject}|${seed.body.length}`" :subject="seed.subject" :body="seed.body" @sent="afterSend" @close="composing = false" />
    <DraftsCard v-if="tab === 'drafts' && (drafts.length || draftSent)" :drafts="drafts" :busy="draftBusy" :can-edit="session.isOwner" :can-send="!!mailbox?.connected" @resolve="resolveDraft" @sent="draftSent = true" @opt-out="optOut" @edited="draftEdited" />
    <p v-if="mailProblem" class="problem" role="alert">{{ mailProblem }}</p>
    <p v-if="threads?.lastError" class="problem" role="alert">The last mail check failed ({{ threads.lastError }}). It tries again every few minutes.</p>
    <MailLeads v-if="tab === 'leads' && session.isOwner" />
    <MailTemplates v-else-if="tab === 'templates' && session.isOwner" :can-use="!!mailbox?.connected" @use="useTemplate" />
    <section v-else-if="tab === 'rules' && session.isOwner" class="pane rules" aria-label="Filters">
      <h2>Filters</h2>
      <p class="hint">A filter looks at new mail only, as it arrives. It never changes mail already in your mailbox.</p>
      <ul v-if="rules.length" class="plain">
        <li v-for="r in rules" :key="r.id">{{ ruleText(r) }} <button type="button" class="link" @click="removeRule(r.id)">Remove rule</button></li>
      </ul>
      <p v-else class="empty">No filters yet.</p>
      <form class="rule" @submit.prevent="saveRule">
        <label>If the <select v-model="draft.field"><option value="from">sender</option><option value="subject">subject</option></select> contains</label>
        <input v-model="draft.value" maxlength="200" aria-label="Text to look for" />
        <label>Put it in <select v-model="draft.labelId"><option value="">no folder</option><option v-for="l in labels" :key="l.id" :value="l.id">{{ l.name }}</option></select></label>
        <label><input v-model="draft.star" type="checkbox" /> Star it</label>
        <label><input v-model="draft.markRead" type="checkbox" /> Mark it read</label>
        <label><input v-model="draft.skipInbox" type="checkbox" /> Skip the inbox</label>
        <button type="submit" :disabled="!draft.value.trim() || ruleNeedsAction">Add filter</button>
      </form>
    </section>
    <div v-else class="panes" :class="{ split: !!thread }">
      <section class="pane list" aria-label="Messages">
        <p v-if="isMailTab && !session.isOwner" class="empty">Mail is private to the owner.</p>
        <template v-else-if="isMailTab && threads?.items.length">
          <div class="toolbar">
            <label v-if="session.isOwner" class="pickbox"><input type="checkbox" class="pick" :checked="allTicked" :indeterminate="someTicked" aria-label="Select all conversations" title="Select all" @change="toggleAll(($event.target as HTMLInputElement).checked)" /></label>
            <BaseButton v-if="thread" type="button" variant="secondary" icon-only icon="arrowLeft" title="Back to the full list" @click="closeThread">Back to the full list</BaseButton>
            <BaseButton v-if="session.isOwner && mailbox?.connected" type="button" variant="secondary" icon-only icon="refresh" :disabled="syncing" :title="threads?.lastSyncedAt ? `Check for new mail. Last checked ${when(threads.lastSyncedAt)}` : 'Check for new mail'" @click="checkNow">Check for new mail</BaseButton>
            <template v-if="selected.length">
              <BaseButton type="button" variant="secondary" icon-only :icon="tab === 'trash' ? 'undo' : 'trash'" :disabled="bulkBusy" :title="tab === 'trash' ? 'Restore selected' : 'Delete selected'" @click="bulkTrash">{{ tab === 'trash' ? 'Restore selected' : 'Delete selected' }}</BaseButton>
              <span class="picked" role="status">{{ selected.length }} selected</span>
            </template>
            <span class="count-all">1&ndash;{{ threads.items.length }} of {{ threads.items.length }}</span>
          </div>
          <ul class="threads">
            <li v-for="t in threads.items" :key="t.id" class="row" :class="{ unread: t.unread, open: thread?.id === t.id }">
              <label class="pickbox"><input v-model="selected" type="checkbox" class="pick" :value="t.id" :aria-label="`Select ${t.subject || 'conversation'}`" /></label>
              <button type="button" class="thread" @click="openThread(t.id)">
                <span class="from">{{ sender(t) }}<span v-if="t.messageCount > 1" class="count"> ({{ t.messageCount }})</span></span>
                <span class="what"><span class="subject">{{ t.subject || '(no subject)' }}</span><span class="snippet"> &ndash; {{ t.snippet }}</span></span>
                <span class="date">{{ short(t.lastAt) }}</span>
              </button>
              <span v-if="session.isOwner" class="hover-actions">
                <button type="button" :aria-label="tab === 'trash' ? 'Restore' : 'Delete'" :title="tab === 'trash' ? 'Restore' : 'Delete'" @click="act(t.id, tab === 'trash' ? 'restore' : 'trash')"><PortalIcon :name="tab === 'trash' ? 'undo' : 'trash'" /></button>
                <button type="button" :aria-label="t.unread ? 'Mark read' : 'Mark unread'" :title="t.unread ? 'Mark read' : 'Mark unread'" @click="act(t.id, t.unread ? 'read' : 'unread')"><PortalIcon :name="t.unread ? 'mailOpen' : 'mailUnread'" /></button>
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
            <BaseButton type="button" variant="secondary" icon-only icon="arrowLeft" class="back" title="Back to list" @click="closeThread">Back to list</BaseButton>
            <template v-if="session.isOwner">
              <BaseButton type="button" variant="secondary" icon-only icon="star" :class="{ filled: thread.starred }" :title="thread.starred ? 'Remove star' : 'Star'" @click="act(thread.id, thread.starred ? 'unstar' : 'star')">{{ thread.starred ? 'Remove star' : 'Star' }}</BaseButton>
              <BaseButton type="button" variant="secondary" icon-only icon="mailUnread" title="Mark unread" @click="act(thread.id, 'unread')">Mark unread</BaseButton>
              <BaseButton type="button" variant="secondary" icon-only icon="send" title="Reply" @click="replying = !replying">Reply</BaseButton>
              <BaseButton v-if="thread.trashed" type="button" variant="secondary" icon-only icon="undo" title="Restore" @click="act(thread.id, 'restore')">Restore</BaseButton>
              <BaseButton v-else type="button" variant="secondary" icon-only icon="trash" title="Delete" @click="act(thread.id, 'trash')">Delete</BaseButton>
            </template>
          </div>
          <p v-if="session.isOwner && (thread.labels.length || addable.length)" class="folders">
            <span v-for="id in thread.labels" :key="id" class="chip">{{ folderName(id) }} <button type="button" :aria-label="`Take out of ${folderName(id)}`" @click="setFolder(id, false)">&times;</button></span>
            <label v-if="addable.length" class="add-folder">
              <span class="sr-only">Add to folder</span>
              <select aria-label="Add to folder" @change="(e) => { setFolder((e.target as HTMLSelectElement).value, true); (e.target as HTMLSelectElement).value = ''; }">
                <option value="">Add to folder&hellip;</option>
                <option v-for="l in addable" :key="l.id" :value="l.id">{{ l.name }}</option>
              </select>
            </label>
          </p>
          <h2>{{ thread.subject || '(no subject)' }}</h2>
          <section v-for="m in thread.messages" :key="m.id" class="msg">
            <p class="meta">
              <strong>{{ m.fromName || m.fromEmail }}</strong> <span v-if="m.fromName">&lt;{{ m.fromEmail }}&gt;</span>
              <span class="dir">{{ m.direction === 'out' ? 'sent' : 'received' }} {{ when(m.sentAt) }}</span><br />
              To: {{ m.to.join(', ') }}<span v-if="m.cc.length"> &middot; Cc: {{ m.cc.join(', ') }}</span>
            </p>
            <MailHtml v-if="htmlById[m.id]" :html="htmlById[m.id]!" />
            <template v-else>
              <p v-if="htmlFailed" class="hint" role="note">The formatted version could not be loaded, so the plain text is shown.</p>
              <pre class="body"><template v-for="(p, i) in plainParts(m.body)" :key="i"><a v-if="p.href" :href="p.href" target="_blank" rel="noopener noreferrer">{{ p.text }}</a><template v-else>{{ p.text }}</template></template></pre>
            </template>
            <p v-if="m.attachments" class="meta">{{ m.attachments }} attachment{{ m.attachments === 1 ? '' : 's' }}. Open them in Gmail.</p>
          </section>
          <MailCompose v-if="replying && session.isOwner" :key="thread.id" :to="replyTo" :subject="replySubject" :reply-to-thread-id="thread.id" @sent="afterSend" @close="replying = false" />
        </article>
        <p v-else class="empty">Select a thread to read it. The contact, their stage and their notes will sit beside it.</p>
      </section>
    </div>
    </div>
    </div>
  </div>
</template>

<style scoped>
.conn-row { display: flex; align-items: center; flex-wrap: wrap; gap: .75rem; margin: 0 0 1rem; }
.conn-hint { font-size: .9em; opacity: .85; }
.notice { margin: 0 0 1rem; padding: .75rem 1rem; background: var(--sea-soft); border-radius: var(--radius-button); }
.panes { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; min-height: 18rem; }
.panes.split { grid-template-columns: minmax(16rem, 24rem) minmax(0, 1fr); }
.pane { background: var(--white); border: 1px solid var(--line); border-radius: var(--radius-card); padding: .5rem; min-width: 0; }
.reading { padding: 1.25rem; overflow: hidden; }
.record, .notice { max-width: 100%; }
.empty { margin: .75rem; opacity: .8; }
.check { margin: 0 0 0 .75rem; vertical-align: middle; }
.toolbar { display: flex; align-items: center; gap: .5rem; padding: .25rem .5rem .5rem 0; border-bottom: 1px solid var(--line); margin-bottom: .25rem; }
.toolbar .count-all { margin-left: auto; font-size: .9em; opacity: .75; }
.toolbar.actions { padding-left: 0; margin-bottom: .75rem; flex-wrap: wrap; }
.toolbar.actions button { margin: 0; }
.toolbar.actions .back { display: none; }
.filled :deep(svg) { fill: currentColor; }
.icon :deep(svg), .hover-actions :deep(svg), .actions :deep(svg) { width: 1.1rem; height: 1.1rem; }
.hover-actions .on :deep(svg), .filled { fill: currentColor; }
/* The list buttons are plain: the global navy button look must not show on a row. */
.row .thread, .row .hover-actions button {
  display: inline-flex; min-height: 0; margin: 0; border: 0; background: transparent; color: inherit; font-weight: inherit; border-radius: var(--radius-button); cursor: pointer;
}
.row .thread:hover:not(:disabled), .row .hover-actions button:hover:not(:disabled) { background: transparent; color: inherit; }
.pick { width: 1.1rem; height: 1.1rem; min-height: 0; margin: 0; padding: 0; cursor: pointer; accent-color: var(--navy); }
.pickbox { display: inline-flex; align-items: center; padding: .4rem .6rem; margin: 0; cursor: pointer; }
/* No selection circles until you point at a row (or the toolbar), or something is already selected. */
.pickbox .pick { opacity: 0; transition: opacity .12s; }
.row:hover .pick, .row:focus-within .pick, .toolbar:hover .pick, .toolbar:focus-within .pick, .pick:checked, .pick:indeterminate, .panes:has(.pick:checked) .pick { opacity: 1; }
.picked { font-size: .9em; }
.toolbar button { margin: 0; }
.row .thread { display: grid; grid-template-columns: 12rem 1fr auto; gap: .75rem; align-items: baseline; flex: 1; min-width: 0; text-align: left; padding: .55rem .5rem; justify-content: stretch; }
.split .row .thread { grid-template-columns: 1fr auto; }
.hover-actions { display: none; position: absolute; right: .5rem; top: 50%; transform: translateY(-50%); gap: .25rem; align-items: center; }
.row:hover .hover-actions, .row:focus-within .hover-actions { display: inline-flex; }
.row:hover .date, .row:focus-within .date { visibility: hidden; }
.row .hover-actions button { padding: .35rem; opacity: .75; }
.row .hover-actions button:hover:not(:disabled), .row .hover-actions button:focus-visible { background: var(--hover-tint); opacity: 1; }
.row .hover-actions .on { color: var(--caution-fg); opacity: 1; }
.icon { font-size: 1.1rem; line-height: 1; }
.threads { list-style: none; margin: 0; padding: 0; }
.row { position: relative; display: flex; align-items: center; border-bottom: 1px solid var(--line); }
.plain { list-style: none; margin: 0 0 1rem; padding: 0; display: grid; gap: .4rem; }
.hint { margin: 0 0 .75rem; opacity: .8; }
.link { border: 0; background: none; color: inherit; text-decoration: underline; cursor: pointer; padding: 0 .25rem; font: inherit; }
.inline { display: flex; gap: .75rem; align-items: end; flex-wrap: wrap; margin-bottom: 1.5rem; }
.rule { display: flex; gap: .75rem 1rem; align-items: center; flex-wrap: wrap; }
.rules { padding: 1.25rem; }
.folders { display: flex; gap: .5rem; align-items: center; flex-wrap: wrap; margin: 0 0 .75rem; }
.chip { display: inline-flex; align-items: center; gap: .25rem; padding: .1rem .5rem; border: 1px solid var(--line); border-radius: var(--radius-button); background: var(--sea-soft); }
.chip button { border: 0; background: none; cursor: pointer; font: inherit; color: inherit; padding: 0 .15rem; }
.row.open { background: var(--sea-soft); }
/* Like Gmail: hover draws a border round the row, it does not tint it. */
.row:hover { outline: 1px solid var(--muted); outline-offset: -1px; z-index: 1; }
.thread .from, .thread .what { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.row.unread .from, .row.unread .subject, .row.unread .date { font-weight: 700; }
.thread .snippet, .thread .count { opacity: .7; }
.thread .date { font-size: .9em; white-space: nowrap; }
.split .thread .what { grid-column: 1 / -1; grid-row: 2; }
.msg { border-top: 1px solid var(--line); padding-top: .75rem; margin-top: .75rem; }
.meta { margin: 0 0 .5rem; font-size: .9em; }
.dir { margin-left: .5rem; opacity: .75; }
.body { white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; margin: 0 0 .5rem; }
@media (max-width: 48rem) { .toolbar.actions .back { display: inline-flex; } .panes, .panes.split { grid-template-columns: 1fr; min-height: 0; } .panes.split .list { display: none; } .thread { grid-template-columns: 1fr auto; } .thread .what { grid-column: 1 / -1; grid-row: 2; } }

/* Gmail-style left menu: mail lists, Labels (folders) with a plus, then Filters. */
.mailnav { padding-top: 3.2rem; } /* level with the first message row, under the list toolbar */
.shell { display: grid; grid-template-columns: 13rem minmax(0, 1fr); gap: 1rem; align-items: start; }
.shell.folded { grid-template-columns: 3.25rem minmax(0, 1fr); gap: .75rem; }
/* Like Gmail: while a conversation is open the menu shrinks to one column of icons and opens over the page on hover or focus. */
.mailnav.rail { position: relative; z-index: 5; }
.mailnav.rail .navin { position: absolute; top: 0; left: 0; width: 3.25rem; overflow: hidden; border-radius: var(--radius-card); transition: width .15s ease; }
.mailnav.rail:hover .navin, .mailnav.rail:focus-within .navin { width: 13rem; background: var(--white); padding-bottom: .5rem; }
.mailnav.rail .item { position: relative; white-space: nowrap; box-sizing: border-box; width: 13rem; }
.mailnav.rail:not(:hover):not(:focus-within) .item { width: 3.25rem; }
.mailnav.rail:not(:hover):not(:focus-within) .group, .mailnav.rail:not(:hover):not(:focus-within) .newfolder { display: none; }
.mailnav.rail:not(:hover):not(:focus-within) .lbl { opacity: 0; }
.mailnav.rail:not(:hover):not(:focus-within) .num { position: absolute; top: .1rem; left: 1.5rem; min-width: .9rem; padding: 0 .2rem; border-radius: 999px; background: var(--navy); color: #fff; font-size: .65em; text-align: center; line-height: 1.3; }
.mailnav.rail:not(:hover):not(:focus-within) .labelrow .x { display: none; }
.main { min-width: 0; }
.nav-toggle { margin: 0; }
.mailnav ul { list-style: none; margin: 0 0 .5rem; padding: 0; display: grid; gap: 2px; }
.mailnav .item { display: flex; align-items: center; gap: .75rem; padding: .45rem .75rem; border-radius: 999px; color: inherit; text-decoration: none; min-height: 0; }
.mailnav .item :deep(svg) { width: 1.1rem; height: 1.1rem; flex: none; }
.mailnav .item { border: 1px solid transparent; }
/* Glass, like the choice bars: a faint see-through tint on hover, a raised pane for the chosen item. */
.mailnav .item:hover { background: color-mix(in srgb, var(--navy) 6%, transparent); border-color: color-mix(in srgb, var(--navy) 10%, transparent); -webkit-backdrop-filter: blur(10px) saturate(1.15); backdrop-filter: blur(10px) saturate(1.15); }
.mailnav .item.on { background: color-mix(in srgb, var(--white) 62%, transparent); border-color: color-mix(in srgb, var(--white) 80%, transparent); -webkit-backdrop-filter: blur(14px) saturate(1.15); backdrop-filter: blur(14px) saturate(1.15); box-shadow: 0 1px 3px rgba(31, 51, 69, .1); font-weight: 700; }
.mailnav .lbl { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mailnav .num { font-size: .85em; font-weight: 600; }
.mailnav .group { display: flex; align-items: center; justify-content: space-between; padding: .5rem .75rem .25rem; font-size: .95em; }
.mailnav .mini { min-height: 0; margin: 0; padding: .3rem; border: 0; background: transparent; color: inherit; border-radius: 999px; cursor: pointer; }
.mailnav .mini:hover:not(:disabled) { background: color-mix(in srgb, var(--navy) 8%, transparent); color: inherit; -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); }
.mailnav .mini :deep(svg) { width: 1rem; height: 1rem; }
.mailnav .labelrow { position: relative; }
.mailnav .labelrow .x { position: absolute; right: .35rem; top: 50%; transform: translateY(-50%); display: none; }
.mailnav .labelrow:hover .x, .mailnav .labelrow:focus-within .x { display: inline-flex; }
.mailnav .newfolder { padding: 0 .5rem .5rem; }
.mailnav .newfolder input { width: 100%; box-sizing: border-box; }
@media (max-width: 48rem) {
  .shell, .shell.folded { grid-template-columns: 1fr; }
  .mailnav.rail { display: none; }
  .mailnav > ul:first-child { display: flex; flex-wrap: wrap; }
}
.page-head { display: flex; align-items: center; gap: .75rem; }
.page-head { justify-content: flex-start; }
.compose-btn { margin: 0; }
</style>
