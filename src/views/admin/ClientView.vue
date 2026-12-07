<script setup lang="ts">
import PortalIcon from '../../components/PortalIcon.vue';
import BaseInput from '../../ui/BaseInput.vue';
import BaseSelect from '../../ui/BaseSelect.vue';
import BaseTextarea from '../../ui/BaseTextarea.vue';
import BaseButton from '../../ui/BaseButton.vue';
import { useFormCheck } from '../../lib/formCheck';
import ClientStageMirror from '../../components/ClientStageMirror.vue';
// Client page: people, approver, people limit, sign-in counts, invitations,
// private notes, onboarding steps and recent activity.
import { computed, inject, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch, type Ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AuthenticatorConfirm from '../../components/AuthenticatorConfirm.vue';
import DeleteClientPanel from '../../components/DeleteClientPanel.vue';
import StepsPanel from '../../components/StepsPanel.vue';
import FilesPanel from '../../components/FilesPanel.vue';
import ConversationPanel from '../../components/ConversationPanel.vue';
import DeliverablesPanel from '../../components/DeliverablesPanel.vue';
import RequirementsPanel from '../../components/RequirementsPanel.vue';
import ReminderSettings from '../../components/ReminderSettings.vue';
import WeeklyUpdatePanel from '../../components/WeeklyUpdatePanel.vue';
import InvoicesPanel from '../../components/InvoicesPanel.vue';
import { adminDownloadLog, adminFiles, type DownloadEntry } from '../../lib/filesApi';
import { useSession } from '../../stores/session';
import { site } from '../../config/site';
import {
  ACTIVITY_LABEL,
  adminApi,
  explain,
  formatDate,
  formatDateTime,
  clientProgress,
  stepBadge,
  type ClientPage,
  type Person,
} from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { CrmRecord } from '../../contract';

/** Validate on submit: buttons stay enabled and say what is missing. */
const check = useFormCheck();
/** Set by RecordShell so the shared header picks up a new name. */
const refreshRecord = inject<(() => Promise<void>) | null>('refreshRecord', null);
/** Set by RecordShell: the status shows in its subtitle line. */
const portalStatus = inject<Ref<{ label: string; tone: string } | null> | null>('portalStatus', null);
const props = defineProps<{ id: string }>();
const session = useSession();
const router = useRouter();
const route = useRoute();
const filesApi = computed(() => adminFiles(props.id));
// A step can add or remove a file (an invoice), so the Files list refreshes with the steps.
const filesPanel = ref<InstanceType<typeof FilesPanel> | null>(null);
function stepsChanged() {
  load();
  filesPanel.value?.refresh();
}
const downloads = ref<DownloadEntry[]>([]);
// Count per file name over the log (the newest 200 downloads the server returns).
const fileCounts = computed(() => {
  const byName = new Map<string, { name: string; count: number; last: string; by: string | null }>();
  for (const d of downloads.value) {
    const f = byName.get(d.name) ?? { name: d.name, count: 0, last: d.at, by: d.by };
    f.count += 1;
    if (d.at > f.last) { f.last = d.at; f.by = d.by; }
    byName.set(d.name, f);
  }
  return [...byName.values()].sort((a, b) => b.last.localeCompare(a.last));
});
const loadDownloads = () => adminDownloadLog(props.id).then((d) => (downloads.value = d)).catch(() => (downloads.value = []));
onMounted(loadDownloads);

const page = ref<ClientPage | null>(null);
const loadProblem = ref('');
const notice = ref<{ ok: boolean; text: string } | null>(null);
const busy = ref(false);

const project = computed(() => page.value?.projects[0] ?? null);

// Close the project by hand, then archive the client. Both ask first; archiving ends their access at once.
const archived = computed(() => !!sales.value?.organization.archivedAt);
const closing = ref<'' | 'project' | 'archive'>('');
async function closeProject() {
  if (!project.value) return;
  busy.value = true;
  notice.value = null;
  try {
    await adminApi.closeProject(project.value.id);
    closing.value = '';
    notice.value = { ok: true, text: 'The project is closed. Its files are removed 6 months from now.' };
    await load();
  } catch (e) {
    notice.value = { ok: false, text: explain(e instanceof ApiError ? e.code : 'unknown') };
  } finally {
    busy.value = false;
  }
}
async function archiveClient() {
  busy.value = true;
  notice.value = null;
  try {
    await adminApi.archiveClient(props.id, true);
    closing.value = '';
    notice.value = { ok: true, text: 'The client is archived. Their portal access has ended. Restoring them later brings them back on the list but does not turn access back on: invite them again.' };
    await load();
  } catch (e) {
    notice.value = { ok: false, text: explain(e instanceof ApiError ? e.code : 'unknown') };
  } finally {
    busy.value = false;
  }
}
/** The project conversation without the client messages I deleted from my own view. My notification list holds the
 *  client messages I still have (it reaches back 60 days), so a recent client message missing from it was deleted.
 *  Older ones, or a full list, are shown as they are. The client always keeps every message. */
async function loadConversation() {
  const r = await adminApi.projectComments(project.value!.id);
  const list = await adminApi.clientItems().catch(() => null);
  if (!list || list.items.length >= 200) return r;
  const mine = new Set(list.items.map((i) => i.id));
  const cutoff = Date.now() - 55 * 86_400_000;
  return { ...r, comments: r.comments.filter((c) => c.authorKind !== 'client' || mine.has(c.id) || Date.parse(c.createdAt) < cutoff) };
}
// ---- tabs: one client's page split into seven, each with its own address (?tab=). Only the open tab loads its panels.
const TABS = [
  { key: 'overview', label: 'Overview', needsProject: false },
  { key: 'start', label: 'Getting started', needsProject: true },
  { key: 'project', label: 'Project', needsProject: true },
  { key: 'requirements', label: 'Requirements', needsProject: true },
  { key: 'messages', label: 'Messages', needsProject: true },
  { key: 'files', label: 'Files and invoices', needsProject: false },
  { key: 'settings', label: 'People and settings', needsProject: false },
] as const;
type TabKey = (typeof TABS)[number]['key'];
const visibleTabs = computed(() => TABS.filter((t) => !t.needsProject || !!project.value));
const tab = computed<TabKey>(() => {
  const asked = String(route.query.tab ?? (route.hash === '#steps-heading' ? 'start' : 'overview'));
  return visibleTabs.value.find((t) => t.key === asked)?.key ?? 'overview';
});
/** "What needs you" beside a tab label, only above zero, from data the page already holds. */
const tabCount = (key: TabKey): { n: number; words: string } | null => {
  if (key === 'start') {
    const n = project.value?.steps.filter((s) => s.status === 'open' && s.state === 'waiting_on_owner').length ?? 0;
    return n > 0 ? { n, words: 'steps waiting on you' } : null;
  }
  if (key === 'requirements') return waitingRequirements.value > 0 ? { n: waitingRequirements.value, words: 'waiting for the approver' } : null;
  return null;
};
const tabStrip = ref<HTMLElement | null>(null);
/** True while more tabs wait off the right edge, so the strip fades there. */
const moreTabs = ref(false);
function checkTabs() {
  const el = tabStrip.value;
  moreTabs.value = !!el && el.scrollWidth - el.scrollLeft - el.clientWidth > 4;
}
/** Keep the open tab in view on a phone, and refresh the fade. */
watch([tab, visibleTabs, page], async () => {
  await nextTick();
  tabStrip.value?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
  checkTabs();
}, { flush: 'post' });
/** Opened from a notification: ?step=, ?deliverable= or ?requirement= names the place to scroll to. */
const focusOf = (kind: 'step' | 'deliverable' | 'requirement') => {
  const v = route.query[kind];
  return typeof v === 'string' && v ? v : undefined;
};
const tabTo = (key: TabKey) => ({ name: 'admin-client', params: { id: props.id }, query: key === 'overview' ? {} : { tab: key } });

const noOpenProject = computed(() => !project.value || project.value.phase === 'closed');
const canStartProject = computed(() => !archived.value && noOpenProject.value && session.isOwner);
const progress = computed(() => clientProgress({
  status: page.value!.organization.status,
  signedIn: page.value!.people.some((p) => !!p.lastSignInAt),
  phase: project.value?.phase ?? null,
}));
watch(() => (page.value ? progress.value : null), (p) => { if (portalStatus && p) portalStatus.value = { label: p.label, tone: p.tone }; }, { immediate: true });
onBeforeUnmount(() => { if (portalStatus) portalStatus.value = null; });
/** The client's next open step and what it waits on, from the steps the page already holds. */
const nextStep = computed(() => {
  const st = project.value?.steps.find((x) => x.status === 'open' && x.type !== 'info');
  return st ? { title: st.title, waits: stepBadge(st).word } : null;
});
const activePeople = computed(() => page.value?.people.filter((p) => p.active) ?? []);
const notInvited = computed(() => activePeople.value.filter((p) => !p.invitedAt));
const personName = (id: string | null) => page.value?.people.find((p) => p.id === id)?.displayName || 'someone';

/** The sales side of the same organization (CRM record). Optional: the page works without it. */
const sales = ref<CrmRecord | null>(null);

/** Change requests the named approver has not approved yet (an extra read; the tab works without it). */
const waitingRequirements = ref(0);
async function load() {
  adminApi.crmRecord(props.id).then((r) => (sales.value = r)).catch(() => (sales.value = null));
  adminApi.requirements(props.id).then((r) => (waitingRequirements.value = r.requirements.filter((x) => x.awaitingApprover).length)).catch(() => (waitingRequirements.value = 0));
  try {
    page.value = await adminApi.getClient(props.id);
    limitChoice.value = page.value.organization.peopleLimit;
  } catch (e) {
    loadProblem.value = explain(e instanceof ApiError ? e.code : 'unknown');
  }
}
onMounted(load);

function fail(e: unknown) {
  notice.value = { ok: false, text: e instanceof ApiError ? explain(e.code, e.field) : explain('unknown') };
}

async function run(action: () => Promise<string>) {
  busy.value = true;
  notice.value = null;
  try {
    const text = await action();
    notice.value = { ok: true, text };
    await load();
    return true;
  } catch (e) {
    fail(e);
    return false;
  } finally {
    busy.value = false;
  }
}

// ---- invitations
function sendInvitations() {
  return run(async () => {
    const r = await adminApi.sendInvitations(props.id);
    const sent = r.invitations.filter((x) => x.result === 'sent').length;
    return sent === r.invitations.length
      ? `Invitations sent to ${sent} ${sent === 1 ? 'person' : 'people'}.`
      : `Invitations sent to ${sent} of ${r.invitations.length}. Try the others again in a minute.`;
  });
}
function resend(p: Person) {
  return run(async () => {
    await adminApi.resendInvitation(p.id);
    return `Invitation sent to ${p.displayName || p.email}.`;
  });
}

// ---- edit a person: portal name, and the sales contact details (role, phone, main contact)
const personEdit = reactive({ id: '', email: '', name: '', title: '', phone: '', isMain: false, open: false });
const salesContact = (email: string) => sales.value?.contacts.find((c) => (c.email ?? '').toLowerCase() === email.toLowerCase()) ?? null;
function editPortalPerson(p: Person) {
  const c = salesContact(p.email);
  Object.assign(personEdit, { id: p.id, email: p.email, name: p.displayName || c?.name || '', title: c?.title ?? '', phone: c?.phone ?? '', isMain: c?.isMain ?? false, open: true });
}
async function savePortalPerson() {
  const ok = await run(async () => {
    await adminApi.crmEditPortalPerson(props.id, personEdit.id, { name: personEdit.name.trim(), title: personEdit.title.trim(), phone: personEdit.phone.trim(), isMain: personEdit.isMain });
    return `${personEdit.name.trim()} saved.`;
  });
  if (ok) personEdit.open = false;
}

// ---- rename
const renaming = ref(false);
const newName = ref('');
async function rename() {
  if (await run(async () => (await adminApi.rename(props.id, newName.value.trim()), 'Name saved.'))) {
    renaming.value = false;
    void refreshRecord?.();
  }
}

// ---- add person
const addOpen = ref(false);

// Every section folds, like the onboarding steps. Quiet ones start closed;
// starting an edit, or jumping from the index, opens the section it belongs to.
const fold = reactive({ notes: false, activity: false });
type FoldKey = keyof typeof fold;
function onFold(key: FoldKey, e: Event) { fold[key] = (e.target as HTMLDetailsElement).open; }
const newPerson = ref({ displayName: '', email: '', send: true });
async function addPerson() {
  const ok = await run(async () => {
    const r = await adminApi.addPerson(props.id, newPerson.value.displayName.trim(), newPerson.value.email.trim(), newPerson.value.send);
    if (r.invitationError) return `Person added. ${explain(r.invitationError)}`;
    if (r.invitation && r.invitation.result !== 'sent') return 'Person added, but the invitation did not go out. Use "Send invitation" to try again.';
    return newPerson.value.send ? 'Person added and invited.' : 'Person added. They can sign in once you send their invitation.';
  });
  if (ok) {
    newPerson.value = { displayName: '', email: '', send: true };
    addOpen.value = false;
  }
}

// ---- sensitive actions: ask for the authenticator code again
type Pending =
  | { kind: 'remove'; person: Person }
  | { kind: 'reactivate'; person: Person }
  | { kind: 'approver'; personId: string }
  | { kind: 'limit'; limit: number };
const pending = ref<Pending | null>(null);
const confirmProblem = ref('');
const approverChoice = ref('');
const limitChoice = ref(3);

const pendingLabel = computed(() => {
  const p = pending.value;
  if (!p) return '';
  if (p.kind === 'remove') return `Remove access for ${p.person.displayName || p.person.email}? They are signed out on their next click.`;
  if (p.kind === 'reactivate') return `Restore access for ${p.person.displayName || p.person.email}? They can sign in again with a code.`;
  if (p.kind === 'approver') return `Make ${personName(p.personId)} the named approver?`;
  return `Change the people limit to ${p.limit}?`;
});

function ask(p: Pending) {
  confirmProblem.value = '';
  notice.value = null;
  pending.value = p;
}

async function confirm(code: string) {
  const p = pending.value;
  if (!p) return;
  busy.value = true;
  confirmProblem.value = '';
  try {
    if (p.kind === 'remove') await adminApi.removePerson(p.person.id, code);
    else if (p.kind === 'reactivate') await adminApi.reactivatePerson(p.person.id, code);
    else if (p.kind === 'approver') await adminApi.setApprover(project.value!.id, p.personId, code);
    else await adminApi.setPeopleLimit(props.id, p.limit, code);
    notice.value = {
      ok: true,
      text:
        p.kind === 'remove' ? 'Access removed.'
        : p.kind === 'reactivate' ? 'Access restored.'
        : p.kind === 'approver' ? 'Approver changed.'
        : 'People limit changed.',
    };
    pending.value = null;
    await load();
  } catch (e) {
    const code = e instanceof ApiError ? e.code : 'unknown';
    if (code === 'authenticator_code_wrong' || code === 'invalid_input') {
      confirmProblem.value = explain('authenticator_code_wrong');
    } else {
      pending.value = null;
      fail(e);
    }
  } finally {
    busy.value = false;
  }
}

// ---- private notes
const noteDraft = ref('');
const editing = ref<{ id: string; body: string } | null>(null);
async function addNote() {
  if (await run(async () => (await adminApi.addNote(props.id, noteDraft.value.trim()), 'Note saved.'))) noteDraft.value = '';
}
async function saveNote() {
  const e = editing.value;
  if (e && (await run(async () => (await adminApi.updateNote(e.id, e.body.trim()), 'Note saved.')))) editing.value = null;
}
function deleteNote(id: string) {
  return run(async () => (await adminApi.deleteNote(id), 'Note deleted.'));
}

function activityText(a: ClientPage['activity'][number]) {
  const label = ACTIVITY_LABEL[a.event] ?? a.event.replace(/_/g, ' ');
  if (a.targetType === 'person' && a.targetId) return `${label}: ${personName(a.targetId)}`;
  if (a.event === 'people_limit_changed') return `${label}: ${a.details.from} to ${a.details.to}`;
  if (a.event === 'approver_changed') return `${label}: ${personName(String(a.details.to ?? ''))}`;
  if (typeof a.details.title === 'string') return `${label}: ${a.details.title}`;
  if (typeof a.details.label === 'string') return `${label}: ${a.details.label}`;
  return label;
}

watch(editing, (v) => { if (v) fold.notes = true; });
</script>

<template>
  <div class="record">
    <p v-if="loadProblem" class="problem" role="alert">{{ loadProblem }}</p>
    <p v-else-if="!page" role="status">Loading…</p>

    <template v-else>
      <p v-if="!session.isOwner" class="readonly-band" role="note">
        <strong>Read-only access.</strong> You can see everything. Changes to the client portal are made by the owner.
      </p>
      <p v-if="notice" :class="notice.ok ? 'ok' : 'problem'" :role="notice.ok ? 'status' : 'alert'">{{ notice.text }}</p>
      <div class="client-tools">
        <router-link class="button-link secondary compact" :to="{ name: 'admin-preview-client', query: { client: props.id } }" title="See the portal exactly as this client sees it. Nothing is changed."><PortalIcon name="eye" />Preview as client</router-link>
        <BaseButton v-if="!renaming && session.isOwner" type="button" variant="secondary" class="compact" @click="(renaming = true), (newName = page.organization.name)" icon="pencil">Rename client</BaseButton>
      </div>
      <form v-if="renaming" class="confirm" novalidate @submit.prevent="check.need('rename', !!newName.trim(), 'Type the client name.', 'rename') && rename()">
        <label for="rename">Client name</label>
        <BaseInput id="rename" v-model="newName" maxlength="200" />
        <div class="row-actions">
          <BaseButton type="submit" :disabled="busy" icon="check">Save name</BaseButton>
          <BaseButton type="button" variant="secondary" @click="(renaming = false), check.clear('rename')" icon="close">Cancel</BaseButton>
        </div>
        <p v-if="check.missingFor('rename')" class="problem" role="alert">{{ check.missingFor('rename') }}</p>
      </form>
      <ClientStageMirror v-if="project" :organization-id="props.id" :steps-done="project.steps.filter((s) => s.status !== 'open').length" :steps-total="project.steps.length" />

      <nav ref="tabStrip" class="client-tabs" :class="{ 'has-more': moreTabs }" aria-label="Client sections" @scroll.passive="checkTabs">
        <router-link v-for="t in visibleTabs" :key="t.key" :to="tabTo(t.key)" class="client-tab" :aria-current="tab === t.key ? 'page' : undefined">{{ t.label }}<span v-if="tabCount(t.key)" class="tab-count"><span aria-hidden="true">{{ tabCount(t.key)!.n }}</span><span class="sr-only">{{ tabCount(t.key)!.n }} {{ tabCount(t.key)!.words }}</span></span></router-link>
      </nav>

      <template v-if="tab === 'overview'">
      <section v-if="project" class="card next-step" aria-labelledby="next-step-heading">
        <h2 id="next-step-heading">Next step</h2>
        <p v-if="nextStep"><strong>{{ nextStep.title }}</strong>. {{ nextStep.waits }}.</p>
        <p v-else>Nothing is waiting.</p>
        <p><router-link :to="tabTo('start')">Open Getting started</router-link></p>
      </section>
      <section v-if="canStartProject" class="card" aria-labelledby="start-heading">
        <h2 id="start-heading">No open project</h2>
        <p>{{ page.organization.name }} has no project in progress. Start one to give them a checklist and open file uploads.</p>
        <router-link class="button-link" :to="{ name: 'admin-start-project', params: { id: props.id } }"><PortalIcon name="flag" />Start project</router-link>
      </section>
      <p v-if="archived" class="hint">Archived. Their portal access has ended. Restore them from Contacts, Past clients; restoring does not turn access back on, so invite them again afterwards.</p>
      <div v-if="notInvited.length > 0 && session.isOwner" class="note">
        <p>
          {{ notInvited.length }} {{ notInvited.length === 1 ? 'person has' : 'people have' }} not been invited yet,
          so they cannot sign in.
        </p>
        <BaseButton type="button" :disabled="busy" @click="sendInvitations" icon="send">Send invitations</BaseButton>
      </div>
      <details class="card fold" id="fold-notes" :open="fold.notes" @toggle="onFold('notes', $event)">
      <summary id="notes-heading">Private notes <span class="hint">{{ page.notes.length }}</span></summary>
      <p class="hint">Only you and your assistant see these. They are never shown to the client.</p>
      <form v-if="session.isOwner" novalidate @submit.prevent="check.need('note', !!noteDraft.trim(), 'Write the note first.', 'note') && addNote()">
        <label for="note">New note</label>
        <BaseTextarea id="note" v-model="noteDraft" rows="3" maxlength="10000" />
        <BaseButton type="submit" :disabled="busy" icon="check">Save note</BaseButton>
        <p v-if="check.missingFor('note')" class="problem" role="alert">{{ check.missingFor('note') }}</p>
      </form>
      <ul class="client-list">
        <li v-for="n in page.notes" :key="n.id">
          <form v-if="editing?.id === n.id && session.isOwner" novalidate @submit.prevent="check.need('edit-note', !!editing.body.trim(), 'The note is empty. Write something, or use Delete.', `note-${n.id}`) && saveNote()">
            <label :for="`note-${n.id}`">Edit note</label>
            <BaseTextarea :id="`note-${n.id}`" v-model="editing.body" rows="3" maxlength="10000" />
            <div class="row-actions">
              <BaseButton type="submit" :disabled="busy" icon="check">Save</BaseButton>
              <BaseButton type="button" variant="secondary" @click="(editing = null), check.clear('edit-note')" icon="close">Cancel</BaseButton>
            </div>
            <p v-if="check.missingFor('edit-note')" class="problem" role="alert">{{ check.missingFor('edit-note') }}</p>
          </form>
          <template v-else>
            <p class="note-body">{{ n.body }}</p>
            <p class="hint">{{ formatDateTime(n.updatedAt) }}</p>
            <div v-if="session.isOwner" class="row-actions">
              <BaseButton type="button" variant="secondary" class="compact" @click="editing = { id: n.id, body: n.body }" icon="pencil" icon-only title="Edit">Edit<span class="sr-only"> note from {{ formatDateTime(n.updatedAt) }}</span></BaseButton>
              <BaseButton type="button" variant="secondary" class="compact" :disabled="busy" @click="deleteNote(n.id)" icon="trash">Delete<span class="sr-only"> note from {{ formatDateTime(n.updatedAt) }}</span></BaseButton>
            </div>
          </template>
        </li>
      </ul>
      </details>
      <details class="card fold" id="fold-activity" :open="fold.activity" @toggle="onFold('activity', $event)">
      <summary id="activity-heading">Recent activity <span class="hint">{{ page.activity.length }}</span></summary>
      <p v-if="page.activity.length === 0">Nothing yet.</p>
      <ul v-else>
        <li v-for="(a, i) in page.activity" :key="i">{{ formatDateTime(a.at) }}: {{ activityText(a) }}</li>
      </ul>
      </details>
      <p class="hint tab-pointer">
        Deals, sales contacts and sales notes are on the
        <router-link :to="{ name: 'admin-contact', params: { id: props.id } }">Sales tab</router-link>.
      </p>
      </template>
      <template v-if="tab === 'start'">
      <section v-if="project" class="card">
        <StepsPanel :organization-id="props.id" :project="project" :focus="focusOf('step')" @changed="stepsChanged" />
      </section>
      </template>
      <template v-if="tab === 'project'">
      <section v-if="project && project.phase !== 'closed'" class="card" aria-labelledby="deliverables-heading">
        <DeliverablesPanel :key="project.id + project.phase" :organization-id="props.id" :project-id="project.id" :focus="focusOf('deliverable')" />
      </section>
      <section v-if="project" class="card" aria-labelledby="weekly-heading">
        <h2 id="weekly-heading">This week</h2>
        <p class="hint">A short note you write yourself. The client sees the newest on Home and the earlier ones in a list. A note cannot be edited: a correction is a new note.</p>
        <WeeklyUpdatePanel :key="project.id" :project-id="project.id" :can-write="session.isOwner && project.phase !== 'closed'" />
      </section>
      <section v-if="project && session.isOwner" class="card" aria-labelledby="approvals-heading">
        <h2 id="approvals-heading">Approval record</h2>
        <p class="hint">One file with this client's approvals (who, what, when, round, the exact link or file shown, their note), the change requests with the impact note they saw, and the activity log. Each download is itself logged.</p>
        <p><a class="button-link secondary" :href="`/api/admin/clients/${props.id}/approvals.csv`" download title="Download a record of every approval for this project"><PortalIcon name="download" />Approval record (CSV)</a></p>
      </section>
      </template>
      <template v-if="tab === 'requirements'">
      <section v-if="project" class="card" aria-labelledby="requirements-heading">
        <h2 id="requirements-heading">Requirements</h2>
        <p class="hint">What the client asked for. Set a status for each one. More than 2 hours of work, or anything that changes price or timeline, is a change request: it gets a number (CR-1, CR-2) the first time you set it, needs your impact note (extra time and price), and then waits for the client's named approver.</p>
        <RequirementsPanel :key="project.id" mode="staff" :organization-id="props.id" :can-write="session.isOwner" :focus="focusOf('requirement')" />
      </section>
      </template>
      <template v-if="tab === 'messages'">
      <section v-if="project && project.phase !== 'closed'" class="card" aria-labelledby="conversation-heading">
        <h2 id="conversation-heading">Project conversation</h2>
        <p class="hint">What the client team wrote to you and what you answered. Comments on a step, a part or a requirement are on that tab.</p>
        <ConversationPanel
          :key="project.id"
          :load="loadConversation"
          :remove="(id: string) => adminApi.clientItemsDelete([id])"
          :post="(body: string) => adminApi.addProjectComment(project!.id, body)"
          :owner-name="site.ownerFirstName"
          :initial="site.ownerFirstName[0]!.toUpperCase()"
          :can-write="session.isOwner"
          label="Project conversation"
        />
      </section>
      <p v-if="project && project.phase === 'closed'" class="hint">This project is closed, so there is no open conversation.</p>
      </template>
      <template v-if="tab === 'files'">
      <section class="card" aria-labelledby="files-heading">
        <h2 id="files-heading">Files</h2>
        <FilesPanel ref="filesPanel" :files="filesApi" :mode="session.isOwner ? 'owner' : 'assistant'" :owner-name="site.ownerFirstName" />
        <details class="download-log">
          <summary>Downloads log</summary>
          <p v-if="!fileCounts.length" class="hint">No downloads yet.</p>
          <div v-else class="table-wrap">
            <table class="stack-table">
              <thead><tr><th>File</th><th>Downloads</th><th>Last downloaded</th><th>By</th></tr></thead>
              <tbody>
                <tr v-for="f in fileCounts" :key="f.name">
                  <td data-label="File"><span class="file-name">{{ f.name }}</span></td>
                  <td data-label="Downloads">{{ f.count }}</td>
                  <td data-label="Last downloaded">{{ formatDateTime(f.last) }}</td>
                  <td data-label="By">{{ f.by ?? 'Someone' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </details>
      </section>
      <section v-if="project" class="card" aria-labelledby="invoices-heading">
        <h2 id="invoices-heading">Invoices</h2>
        <p class="hint">The client sees an invoice once you mark it sent, and sees whether it is paid. Each invoice keeps its own currency.</p>
        <InvoicesPanel :key="project.id" :organization-id="props.id" :projects="[{ id: project.id, name: project.name }]" :can-write="session.isOwner" />
      </section>
      </template>
      <template v-if="tab === 'settings'">
      <section class="card" aria-labelledby="people-heading">
      <h2 id="people-heading">People <span class="hint">{{ activePeople.length }} of {{ page.organization.peopleLimit }}<template v-if="notInvited.length"> · {{ notInvited.length }} not invited</template></span></h2>
      <div class="table-wrap">
        <table class="stack-table" aria-labelledby="people-heading">
          <thead>
            <tr>
              <th scope="col">Person</th>
              <th scope="col">Access</th>
              <th scope="col">This month / last month</th>
              <th scope="col"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in page.people" :key="p.id">
              <td class="person-cell">
                {{ p.displayName || '(no name)' }}<br /><span class="hint">{{ p.email }}</span>
                <template v-if="salesContact(p.email)?.title"><br /><span class="hint">{{ salesContact(p.email)!.title }}</span></template>
                <strong v-if="project?.approverPersonId === p.id"><br />Named approver</strong>
                <strong v-if="salesContact(p.email)?.isMain"><br />Main contact</strong>
              </td>
              <td data-label="Access" class="usage-cell">
                <span v-if="!p.active">Removed</span>
                <span v-else-if="p.invitedAt">Invited {{ formatDate(p.lastInvitedAt) }}</span>
                <span v-else>Not invited yet</span>
                <span class="hint">Last sign-in {{ formatDateTime(p.lastSignInAt) }}</span>
              </td>
              <td data-label="This month / last month" class="usage-cell">
                <span>Sign-ins {{ p.signInsThisMonth }} / {{ p.signInsLastMonth }}</span>
                <span>Codes {{ p.codesThisMonth }} / {{ p.codesLastMonth }}</span>
              </td>
              <td class="actions-cell">
                <div v-if="p.active && session.isOwner" class="row-actions">
                  <BaseButton type="button" variant="secondary" class="compact" :disabled="busy" @click="editPortalPerson(p)" icon="pencil" icon-only title="Edit">
                    Edit<span class="sr-only"> {{ p.displayName || p.email }}</span>
                  </BaseButton>
                  <BaseButton type="button" variant="secondary" class="compact" :disabled="busy" @click="resend(p)" icon="send">
                    {{ p.invitedAt ? 'Resend invite' : 'Send invite' }}<span class="sr-only"> to {{ p.displayName || p.email }}</span>
                  </BaseButton>
                  <BaseButton type="button" variant="danger" class="compact" :disabled="busy" @click="ask({ kind: 'remove', person: p })" icon="trash" icon-only title="Remove">
                    Remove access<span class="sr-only"> for {{ p.displayName || p.email }}</span>
                  </BaseButton>
                </div>
                <div v-else-if="session.isOwner" class="row-actions">
                  <BaseButton type="button" variant="secondary" class="compact" :disabled="busy" @click="ask({ kind: 'reactivate', person: p })" icon="undo">
                    Restore access<span class="sr-only"> for {{ p.displayName || p.email }}</span>
                  </BaseButton>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <form v-if="personEdit.open && session.isOwner" id="portal-person-form" class="confirm" novalidate
        @submit.prevent="check.need('edit-person', !!personEdit.name.trim(), 'Type their name first.', 'pe-name') && savePortalPerson()">
        <h3>Edit {{ personEdit.name || personEdit.email }}</h3>
        <div class="two-col">
          <div><label for="pe-name">Name</label><BaseInput id="pe-name" v-model="personEdit.name" maxlength="120" /></div>
          <div>
            <label for="pe-email">Email</label><BaseInput id="pe-email" :value="personEdit.email" readonly aria-describedby="pe-email-hint" />
            <span id="pe-email-hint" class="hint">They sign in with this email. To use a new one, remove their access and add them again.</span>
          </div>
          <div><label for="pe-title">Role (optional)</label><BaseInput id="pe-title" v-model="personEdit.title" maxlength="200" /></div>
          <div><label for="pe-phone">Phone (optional)</label><BaseInput id="pe-phone" v-model="personEdit.phone" maxlength="60" /></div>
        </div>
        <label class="radio"><input v-model="personEdit.isMain" type="checkbox" /> Main contact</label>
        <p class="hint">The same details show on the Sales tab. Only one person is the main contact.</p>
        <div class="row-actions">
          <BaseButton type="submit" :disabled="busy" icon="check">Save person</BaseButton>
          <BaseButton type="button" variant="secondary" @click="(personEdit.open = false), check.clear('edit-person')" icon="close">Cancel</BaseButton>
        </div>
        <p v-if="check.missingFor('edit-person')" class="problem" role="alert">{{ check.missingFor('edit-person') }}</p>
      </form>

      <AuthenticatorConfirm v-if="pending && session.isOwner" :action="pendingLabel" :busy="busy" :problem="confirmProblem"
        @confirm="confirm" @cancel="pending = null" />

      <BaseButton v-if="session.isOwner && !addOpen" type="button" variant="secondary" @click="addOpen = true" icon="plus">Add person</BaseButton>
      <form v-if="session.isOwner && addOpen" class="confirm" novalidate @submit.prevent="check.need('person', !!newPerson.displayName.trim(), 'Type their name.', 'new-name') && check.need('person', newPerson.email.trim().includes('@'), 'Type their email address.', 'new-email') && addPerson()">
        <h3>Add person</h3>
        <p v-if="activePeople.length >= page.organization.peopleLimit" class="hint">
          The people limit is reached. Raise the limit below before adding someone.
        </p>
        <div class="two-col">
          <div>
            <label for="new-name">Name</label>
            <BaseInput id="new-name" v-model="newPerson.displayName" maxlength="120" autocomplete="off" />
          </div>
          <div>
            <label for="new-email">Email</label>
            <BaseInput id="new-email" v-model="newPerson.email" type="email" inputmode="email" autocomplete="off" />
          </div>
        </div>
        <label class="radio"><input v-model="newPerson.send" type="checkbox" /> Send the invitation now</label>
        <div class="row-actions">
          <BaseButton type="submit" :disabled="busy" icon="plus">Add person</BaseButton>
          <BaseButton type="button" variant="secondary" @click="(addOpen = false), check.clear('person')" icon="close">Cancel</BaseButton>
        </div>
        <p v-if="check.missingFor('person')" class="problem" role="alert">{{ check.missingFor('person') }}</p>
      </form>

      <div v-if="session.isOwner" class="two-col field-pair">
        <form v-if="project" novalidate @submit.prevent="check.need('approver', !!approverChoice, 'Choose who the new approver is.', 'approver') && ask({ kind: 'approver', personId: approverChoice })">
          <h3>Named approver</h3>
          <p>Now: <strong>{{ project.approverPersonId ? personName(project.approverPersonId) : 'nobody yet' }}</strong></p>
          <label for="approver">Change to</label>
          <BaseSelect id="approver" v-model="approverChoice">
            <option value="" disabled>Choose a person</option>
            <option v-for="p in activePeople.filter((x) => x.id !== project!.approverPersonId)" :key="p.id" :value="p.id">
              {{ p.displayName || p.email }}
            </option>
          </BaseSelect>
          <BaseButton type="submit" :disabled="busy" icon="pencil">Change approver</BaseButton>
          <p v-if="check.missingFor('approver')" class="problem" role="alert">{{ check.missingFor('approver') }}</p>
        </form>
        <form novalidate @submit.prevent="check.need('limit', limitChoice !== page.organization.peopleLimit, 'That is already the limit. Type a different number.', 'limit') && ask({ kind: 'limit', limit: limitChoice })">
          <h3>People limit</h3>
          <p>Now: <strong>{{ page.organization.peopleLimit }}</strong> ({{ activePeople.length }} with access)</p>
          <label for="limit">New limit</label>
          <BaseInput id="limit" v-model.number="limitChoice" type="number" :min="Math.max(1, activePeople.length)" max="50" />
          <BaseButton type="submit" :disabled="busy" icon="pencil">Change limit</BaseButton>
          <p v-if="check.missingFor('limit')" class="problem" role="alert">{{ check.missingFor('limit') }}</p>
        </form>
      </div>
      <p v-if="session.isOwner" class="hint">Removing access, changing the approver and changing the limit ask for your authenticator code again.</p>
      </section>
      <section v-if="project" class="card" aria-labelledby="reminders-heading">
        <h2 id="reminders-heading">Reminders</h2>
        <p class="hint">Each item with a due date can send the person one gentle email before it is due (9:00 to 17:00 Eastern, weekdays). Choose Off for an item that needs none. Nothing is emailed to the client when something is late: it moves to your list on Today.</p>
        <ReminderSettings :key="project.id" :organization-id="props.id" :can-write="session.isOwner" />
      </section>
      <section class="card closing-card" aria-labelledby="closing-heading">
        <h2 id="closing-heading">Danger zone</h2>
        <p class="hint">Close the project when the work is finished. Archive ends portal access and keeps everything. Delete removes the client for good.</p>
        <div v-if="!archived && session.isOwner" class="row-actions">
          <BaseButton v-if="project && project.phase !== 'closed'" type="button" variant="caution" @click="closing = 'project'" icon="close">Close project</BaseButton>
          <BaseButton type="button" variant="caution" @click="closing = 'archive'" icon="archive">Archive client</BaseButton>
        </div>
        <div v-if="closing === 'project' && session.isOwner" class="confirm" role="group" aria-label="Close this project">
          <p>Close “{{ project?.name }}”? The client keeps portal access. Their files for this project are removed 6 months after today.</p>
          <div class="row-actions">
            <BaseButton type="button" variant="caution" :disabled="busy" @click="closeProject" icon="check">Yes, close the project</BaseButton>
            <BaseButton type="button" variant="secondary" @click="closing = ''" icon="close">Cancel</BaseButton>
          </div>
        </div>
        <div v-if="closing === 'archive' && session.isOwner" class="confirm" role="group" aria-label="Archive this client">
          <p>Archive {{ page.organization.name }}? They become a past client and <strong>lose portal access right away</strong>, including anyone signed in now. Nothing is deleted. You can restore them from Contacts, Past clients; access does not come back with it, so you would invite them again.</p>
          <p v-if="project && project.phase !== 'closed'" class="hint">Their project is still open. Close it first if the work is finished.</p>
          <div class="row-actions">
            <BaseButton type="button" variant="caution" :disabled="busy" @click="archiveClient" icon="archive">Yes, archive and end access</BaseButton>
            <BaseButton type="button" variant="secondary" @click="closing = ''" icon="close">Cancel</BaseButton>
          </div>
        </div>
        <DeleteClientPanel v-if="session.isOwner" :organization-id="props.id" :name="page.organization.name"
          @deleted="router.push({ name: 'admin-contacts' })" />
      </section>
      </template>

      

      

      

      

      
    </template>
  </div>
</template>

<style scoped>
.client-tools { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; margin: .5rem 0 0; }
.client-tools .button-link { margin: 0; }
.client-tabs.has-more { -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 2.5rem), transparent); mask-image: linear-gradient(to right, #000 calc(100% - 2.5rem), transparent); }
.note-body { white-space: pre-wrap; margin: 0; }
.client-tabs { display: flex; gap: 1.25rem; border-bottom: 1px solid var(--row-line); margin: 1rem 0; overflow-x: auto; white-space: nowrap; }
.client-tab { padding: .6rem 0; min-height: 44px; display: inline-flex; align-items: center; color: inherit; text-decoration: none; border-bottom: 3px solid transparent; }
.client-tab[aria-current='page'] { font-weight: 700; border-bottom-color: currentColor; }
.client-tab:hover { text-decoration: underline; }
.tab-count { margin-left: .4rem; min-width: 1.4rem; padding: 0 .4rem; border-radius: 999px; border: 1px solid currentColor; font-size: var(--text-caption); font-weight: 700; text-align: center; }
</style>
