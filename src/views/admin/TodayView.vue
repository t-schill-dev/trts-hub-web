<script setup lang="ts">
import { PROBLEMS } from '../../copy/problems';
import PortalIcon from '../../components/PortalIcon.vue';
import JobFlagsCard from '../../components/JobFlagsCard.vue';
import BusinessHealth from '../../components/BusinessHealth.vue';
import BaseButton from '../../ui/BaseButton.vue';
// Today: one ranked list of everything that needs the owner, read mostly. Each row links to the record where the
// change is made; owner tasks and message tasks can be checked off right here. Follow-ups come from the pipeline
// (open deals with a follow-up date); client steps, calls, calendar events and messages are listed too.
// Bands: Late, Today, Coming up, No date. Tasks made from a client message link back to the message.
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
import { placeLink } from '../../lib/clientItems';
import { ApiError } from '../../lib/api';
import type { z } from 'zod';
import { formatCalendarDate } from '../../lib/format';
import type { JobFlag, StaffDraft, TodaysFewItem, overdueItem, CalendarEvent, CrmCall, CrmClientStep, CrmContactRow, CrmFollowUp, CrmTask, CrmTaskDetail, ProjectOverviewRow, InvoiceRecord } from '../../contract';
import type { RouteLocationRaw } from 'vue-router';
import { greeting } from '../../copy/client';
import { site } from '../../config/site';
import { STAGE_LABEL, followUp } from '../../lib/crm';
import { useSession } from '../../stores/session';
import '../../preview/preview.css';

const session = useSession();
const followUps = ref<CrmFollowUp[]>([]);
const calls = ref<CrmCall[]>([]);
const clientSteps = ref<CrmClientStep[]>([]);
/** Open tasks that came from a client message (task id to the conversation it leads back to), and every other open task. */
const tasks = ref<CrmTask[]>([]);
const ownTasks = ref<CrmTask[]>([]);
const taskContacts = ref<{ id: string; name: string }[]>([]);
const taskLinks = ref<Record<string, string>>({});
/** Task id to the message it was made from, so the title opens that message on the client's page. */
const taskComments = ref<Record<string, string>>({});
const agenda = ref<CalendarEvent[]>([]);
const websiteLeads = ref<CrmContactRow[]>([]);
type OverdueItem = z.infer<typeof overdueItem>;
const overdue = ref<OverdueItem[]>([]);
/** Every open task and the ones finished in the last 7 days, the open projects and every contact: feed the business health check. Bonuses, so Today loads without them. */
const healthProjects = ref<ProjectOverviewRow[]>([]);
const healthContacts = ref<CrmContactRow[]>([]);
const healthInvoices = ref<InvoiceRecord[]>([]);
const overview = ref<CrmTaskDetail[]>([]);
async function loadOverview() {
  try {
    overview.value = (await adminApi.crmTasks()).tasks;
  } catch {
    overview.value = [];
  }
}
onMounted(async () => {
  await loadOverview();
  try { healthProjects.value = await adminApi.projectsOverview(true); } catch { healthProjects.value = []; }
  try { healthInvoices.value = (await adminApi.invoices()).invoices; } catch { healthInvoices.value = []; }
});
const loading = ref(true);
const problem = ref('');

async function load() {
  try {
    const r = await adminApi.crmToday();
    followUps.value = r.followUps;
    calls.value = r.calls;
    clientSteps.value = r.clientSteps;
    try {
      const all = (await adminApi.inboxTaskLinks()).links;
      const links = Object.fromEntries(all.map((l) => [l.taskId, l.projectId]));
      taskComments.value = Object.fromEntries(all.map((l) => [l.taskId, l.commentId]));
      taskLinks.value = links;
      tasks.value = r.tasks.filter((t) => !t.done && links[t.id]);
      ownTasks.value = r.tasks.filter((t) => !t.done && !links[t.id]);
    } catch {
      taskLinks.value = {};
      tasks.value = [];
      ownTasks.value = r.tasks.filter((t) => !t.done);
    }
    // Linked calendars are a bonus here: if they cannot be read, Today still loads.
    // Booked Cal.com calls already have their own rows, so only calendar events show.
    try {
      const day = Date.now();
      const cal = await adminApi.calendarEvents(new Date(day - 12 * 3600_000).toISOString(), new Date(day + 36 * 3600_000).toISOString());
      agenda.value = cal.events.filter((e) => e.source === 'calendar' && (e.allDay ? e.startsAt.slice(0, 10) : dayOf(e.startsAt)) === todayKey());
    } catch {
      agenda.value = [];
    }
    // Client items 3 or more business days late: a bonus too, and never an email to the client.
    try {
      overdue.value = (await adminApi.overdue()).items;
    } catch {
      overdue.value = [];
    }
    // New from the website: inbound leads nobody has contacted yet. Also a bonus.
    try {
      const all = await adminApi.crmContacts();
      healthContacts.value = all;
      taskContacts.value = all.filter((c) => c.active).map((c) => ({ id: c.organizationId, name: c.name })).sort((a, b) => a.name.localeCompare(b.name));
      websiteLeads.value = all
        .filter((c) => c.active && c.lifecycle === 'lead' && c.origin === 'inbound' && c.stage === 'to_contact')
        .sort((a, b) => (b.lastActivityAt ?? '').localeCompare(a.lastActivityAt ?? ''))
        .slice(0, 5);
    } catch {
      websiteLeads.value = [];
      taskContacts.value = [];
    }
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load Today. Please reload.';
  } finally {
    loading.value = false;
  }
}
onMounted(load);
/** The owner checked a task off: save it, then drop the row. A failed save unticks the box and says why. */
async function finishRow(r: Row, event: Event) {
  if (!r.taskId) return;
  try {
    await adminApi.crmSetTaskDone(r.taskId, true);
    tasks.value = tasks.value.filter((x) => x.id !== r.taskId);
    ownTasks.value = ownTasks.value.filter((x) => x.id !== r.taskId);
  } catch (e) {
    (event.target as HTMLInputElement).checked = false;
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.saveFailed;
  }
}

/** "No show" on a call that has started: the call leaves the list, a note and a follow-up task are made. */
const noShowBusy = ref('');
const noShowNote = ref('');
async function markNoShow(r: Row) {
  if (!r.noShowUid || noShowBusy.value) return;
  noShowBusy.value = r.noShowUid;
  noShowNote.value = '';
  problem.value = '';
  try {
    await adminApi.markBookingNoShow(r.noShowUid);
    calls.value = calls.value.filter((k) => k.uid !== r.noShowUid);
    noShowNote.value = `Marked as a no show: ${r.sub}. It is on their timeline and a follow-up task is on Today. If the rebooking rule is On, they get one short email with your booking link.`;
    await load();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.saveFailed;
  } finally {
    noShowBusy.value = '';
  }
}

// ---- Today's few: up to 5 suggested contacts a day. Never added by itself; one click adds one person to New. ----
const few = ref<TodaysFewItem[]>([]);
const fewLeft = ref(0);
const fewNote = ref('');
const fewConfirm = ref<{ id: string; name: string; current: number; limit: number } | null>(null);
const fewBusy = ref('');
async function loadFew() {
  try {
    const r = await adminApi.crmTodaysFew();
    few.value = r.items;
    fewLeft.value = r.limit - r.addedToday;
  } catch {
    few.value = [];
  }
}
onMounted(loadFew);

// Waiting on you: the newest unread client messages and comments, each opening where it was written on the client's page.
type NewItem = Awaited<ReturnType<typeof adminApi.inboxItems>>['items'][number];
const newItems = ref<NewItem[]>([]);
const newCount = ref(0);
onMounted(async () => {
  try {
    const r = await adminApi.inboxItems('all', 'unread');
    newItems.value = r.items.filter((i) => i.kind !== 'task').slice(0, 5);
    newCount.value = r.filters.unread;
  } catch {
    newItems.value = [];
    newCount.value = 0;
  }
});
// Opens it where it is: a message in the client's Messages tab at that message, a comment on its step, part or requirement.
const newLink = (i: NewItem) => placeLink({ organizationId: i.organizationId, area: i.area, targetId: i.targetId, id: i.id });
const newSnippet = (t: string) => (t.length > 90 ? `${t.slice(0, 90)}…` : t);

// Drafts live in Email, Drafts. Today only says how many wait.
const drafts = ref<StaffDraft[]>([]);
onMounted(async () => {
  try {
    drafts.value = (await adminApi.staffDrafts()).drafts;
  } catch {
    drafts.value = [];
  }
});
// Scheduled jobs that failed or stopped running: a bonus too, shown only when something is flagged.
// The mail sync's flag is shown on the Email tab instead.
const jobFlags = ref<JobFlag[]>([]);
const notMail = (f: JobFlag[]) => f.filter((x) => x.job !== 'mail_sync');
const jobBusy = ref('');
onMounted(async () => {
  try {
    jobFlags.value = notMail((await adminApi.jobFlags()).flags);
  } catch {
    jobFlags.value = [];
  }
});
async function ackJob(job: string) {
  jobBusy.value = job;
  try {
    jobFlags.value = notMail((await adminApi.ackJobFlag(job)).flags);
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.saveFailed;
  } finally {
    jobBusy.value = '';
  }
}
async function addFew(i: TodaysFewItem, force = false) {
  fewBusy.value = i.organizationId; fewNote.value = ''; problem.value = '';
  try {
    const r = await adminApi.crmAddTodaysFew(i.organizationId, force);
    if (r.needsConfirm) { fewConfirm.value = { id: i.organizationId, name: i.name, current: r.needsConfirm.current, limit: r.needsConfirm.limit }; return; }
    fewConfirm.value = null;
    fewNote.value = `${i.name} is on the pipeline in New.`;
    await loadFew();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not add them. Please try again.';
  } finally {
    fewBusy.value = '';
  }
}

/** What the owner has to do on a client's step, so the row never reads as the client's own task. */
const OWNER_MOVE: Record<CrmClientStep['reason'], (title: string) => string> = {
  add_link: (t) => `Add the link: ${t}`,
  list_documents: (t) => `List the documents needed: ${t}`,
  confirm_done: (t) => `Confirm it is done: ${t}`,
  owner_step: (t) => t,
};

const due = computed(() => followUps.value.filter((f) => ['overdue', 'today'].includes(followUp(f.followUpOn).tone)));
const later = computed(() => followUps.value.filter((f) => followUp(f.followUpOn).tone === 'soon'));
const summary = computed(() => {
  const n = due.value.length;
  const c = todaysCalls.value.length;
  const s = clientRows.value.length;
  if (!n && !c && !s) return 'Nothing needs you right now.';
  // Only the counts that are not zero, so the line stays short.
  const parts = [
    n && `${n} ${n === 1 ? 'follow-up' : 'follow-ups'} due`,
    c && `${c} ${c === 1 ? 'call' : 'calls'} today`,
    s && `${s} ${s === 1 ? 'client' : 'clients'} waiting on you`,
  ].filter(Boolean);
  const text = parts.join(', ');
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
});
const dayOf = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: site.timeZone }).format(new Date(iso));
const callTime = (iso: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: site.timeZone, hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
const todayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: site.timeZone }).format(new Date());
const todaysCalls = computed(() => calls.value.filter((k) => dayOf(k.startsAt) === todayKey()));
const laterCalls = computed(() => calls.value.filter((k) => dayOf(k.startsAt) > todayKey()));
const tone = (on: string | null) => { const t = followUp(on).tone; return t === 'none' ? 'soon' : t; };

const hello = computed(() => greeting(new Date(), session.isOwner ? site.ownerFirstName : session.me?.displayName));
const dateLine = new Intl.DateTimeFormat('en-US', { timeZone: site.timeZone, weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());

type Row = {
  key: string; kind: string; title: string; sub: string; when: string;
  tone: 'overdue' | 'today' | 'soon' | 'waiting'; rank: number; sort: string;
  to: RouteLocationRaw; orgId: string;
  /** Set on tasks: the owner can check the row off here. */
  taskId?: string;
  /** Set on a call that has already started: the owner can mark it "No show". */
  noShowUid?: string;
};
const byUrgency = (a: Row, b: Row) => a.rank - b.rank || a.sort.localeCompare(b.sort);
/** The band a row sits in: 0 Late, 1 Today, 2 Coming up (dated later), 3 No date. */
const bandOf = (t: Row['tone'], dated: boolean) => (t === 'overdue' ? 0 : t === 'today' ? 1 : dated ? 2 : 3);
const BAND_LABELS = ['Late', 'Today', 'Coming up', 'No date'];

/**
 * Clients: one row per client that is waiting on the owner, showing only its next step. A client whose items are
 * 3 or more business days late with the client, and who has nothing waiting on the owner, is listed too, tagged late.
 */
const clientRows = computed<Row[]>(() => {
  const best = new Map<string, Row>();
  const keep = (r: Row) => {
    const have = best.get(r.orgId);
    if (!have || byUrgency(r, have) < 0) best.set(r.orgId, r);
  };
  for (const k of clientSteps.value) {
    const on = k.dueAt ? dayOf(k.dueAt) : null;
    if (on && on > todayKey()) continue; // dated after today: listed in the Calendar's Upcoming
    const t = on ? tone(on) : 'waiting';
    keep({ key: `s-${k.stepId}`, kind: 'Your move', title: (OWNER_MOVE[k.reason] ?? OWNER_MOVE.owner_step)(k.title), sub: k.organizationName,
      when: on ? followUp(on).text : 'No date', tone: t, rank: bandOf(t, !!on), sort: on ?? '',
      to: { name: 'organization-project', params: { id: k.organizationId }, query: { step: k.stepId } }, orgId: k.organizationId });
  }
  for (const o of overdue.value) {
    if (best.has(o.organizationId)) continue;
    const query = o.kind === 'step' ? { step: o.targetId } : o.kind === 'round' ? { deliverable: o.targetId } : {};
    keep({ key: `late-${o.kind}-${o.targetId}`, kind: 'With the client', title: o.title, sub: `${o.organizationName} · due ${formatCalendarDate(o.dueOn)}`,
      when: `${o.businessDaysOverdue} business days late`, tone: 'overdue', rank: 0, sort: o.dueOn,
      to: { name: 'organization-project', params: { id: o.organizationId }, query }, orgId: o.organizationId });
  }
  return [...best.values()];
});
/** Pipeline: follow-ups, today's calls and new website leads. */
const contactRows = computed<Row[]>(() => {
  const rows: Row[] = [];
  for (const f of due.value) {
    const t = tone(f.followUpOn);
    rows.push({ key: `f-${f.dealId}`, kind: 'Follow-up', title: f.nextStep || 'Follow up', sub: `${f.organizationName} · ${STAGE_LABEL[f.stage]}`,
      when: followUp(f.followUpOn).text, tone: t, rank: bandOf(t, true), sort: f.followUpOn,
      to: { name: 'organization', params: { id: f.organizationId } }, orgId: f.organizationId });
  }
  for (const k of todaysCalls.value) {
    rows.push({ key: `c-${k.uid}`, kind: 'Call', title: k.title, sub: k.organizationName, when: callTime(k.startsAt), tone: 'today',
      rank: 1, sort: k.startsAt, to: { name: 'organization', params: { id: k.organizationId } }, orgId: k.organizationId,
      noShowUid: new Date(k.startsAt).getTime() <= Date.now() ? k.uid : undefined });
  }
  for (const c of websiteLeads.value) {
    rows.push({ key: `lead-${c.organizationId}`, kind: 'New lead', title: c.name,
      sub: [c.contactName !== c.name ? c.contactName : null, c.source].filter(Boolean).join(' · ') || 'Inbound lead', when: 'Not contacted yet', tone: 'waiting',
      rank: 3, sort: '', to: { name: 'organization', params: { id: c.organizationId } }, orgId: c.organizationId });
  }
  return rows;
});
/** Calendar events for today, by time. */
const calendarRows = computed<Row[]>(() => agenda.value.map((e) => ({
  key: `e-${e.id}`, kind: "Calendar", title: e.title, sub: e.calendarName ?? "",
  when: e.allDay ? 'All day' : callTime(e.startsAt), tone: 'today', rank: 1, sort: e.allDay ? '' : e.startsAt,
  to: { name: 'admin-calendar' }, orgId: '',
})));
/** Tasks made from a client message: checked off here, and the title opens the message. */
const messageRows = computed<Row[]>(() => tasks.value.map((t) => {
  const on = t.dueOn ?? null;
  const tn = on ? tone(on) : 'waiting';
  return { key: `m-${t.id}`, kind: 'Message', title: t.title, sub: t.organizationName ?? 'Client message',
    when: on ? followUp(on).text : 'No due date', tone: tn, rank: bandOf(tn, !!on), sort: on ?? '',
    to: t.organizationId && taskComments.value[t.id]
      ? placeLink({ organizationId: t.organizationId, area: 'message', id: taskComments.value[t.id] })
      : { name: 'admin-inbox', query: { thread: taskLinks.value[t.id] } },
    orgId: '', taskId: t.id };
}));
/** The owner's own open tasks, checked off here too. */
const ownRows = computed<Row[]>(() => ownTasks.value.map((t) => {
  const on = t.dueOn ?? null;
  const tn = on ? tone(on) : 'waiting';
  return { key: `t-${t.id}`, kind: 'Task', title: t.title, sub: t.organizationName ?? 'No contact',
    when: on ? followUp(on).text : 'No due date', tone: tn, rank: bandOf(tn, !!on), sort: on ?? '',
    to: { name: 'admin-tasks' }, orgId: '', taskId: t.id };
}));

const rows = computed<Row[]>(() => [...clientRows.value, ...contactRows.value, ...calendarRows.value, ...messageRows.value, ...ownRows.value].sort(byUrgency));
const bands = computed(() => BAND_LABELS.map((label, rank) => ({ label, rank, rows: rows.value.filter((r) => r.rank === rank) })).filter((b) => b.rows.length));
const countsLine = computed(() => {
  const n = (rank: number) => rows.value.filter((r) => r.rank === rank).length;
  const parts = [`${n(0)} late`, `${n(1)} today`, `${n(2)} coming up`, `${n(3)} with no date`].filter((p) => !p.startsWith('0 '));
  return parts.length ? parts.join(' · ') : 'Nothing waiting';
});
/** What is scheduled after today (the Calendar's Upcoming list shows it), for the small link at the bottom. */
const upcomingCount = computed(() => later.value.length + laterCalls.value.length + clientSteps.value.filter((k) => k.dueAt && dayOf(k.dueAt) > todayKey()).length);
</script>

<template>
  <div class="page-head">
    <div>
      <h1>{{ hello }}</h1>
      <p class="lead-line" role="status">{{ dateLine }}. {{ loading ? 'Loading…' : summary }}</p>
    </div>
  </div>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>

  <template v-if="!loading">
    <JobFlagsCard v-if="jobFlags.length" :flags="jobFlags" :busy="jobBusy" @ack="ackJob" />

    <BusinessHealth class="today-health" :projects="healthProjects" :contacts="healthContacts" :invoices="healthInvoices" :today="todayKey()" :day-of="dayOf" />

    <section v-if='newItems.length' class='panel' aria-labelledby='new-h'>
      <h2 id='new-h'>New from clients <span class='group-count'>{{ newCount }}</span></h2>
      <ul class='row-list'>
        <li v-for='i in newItems' :key='i.id'>
          <span class='row-main'>
            <router-link class='row-title' :to='newLink(i)'><PortalIcon name='message' /><strong>{{ i.organizationName }}</strong></router-link>
            <span class='row-sub'>{{ i.projectName }} · {{ i.kind === 'comment' ? 'Comment' : 'Message' }}: {{ newSnippet(i.body) }}</span>
          </span>
        </li>
      </ul>
      <p class='see-all'><router-link :to="{ name: 'admin-messages', query: { view: 'unread' } }">Open all unread</router-link></p>
    </section>

    <section class="today panel" aria-labelledby="next-h">
      <div class="today-head">
        <h2 id="next-h">Do next</h2>
        <p class="today-counts">{{ countsLine }}</p>
      </div>
      <p v-if="noShowNote" class="ok" role="status">{{ noShowNote }}</p>
      <p v-if="!rows.length" class="note all-clear m-fade-in">Nothing is waiting on you in Clients, the pipeline, calendar or messages.</p>
      <div v-for="b in bands" :key="b.rank" class="band">
        <h3 class="band-h" :class="`band-${b.rank}`">{{ b.label }} <span class="group-count">{{ b.rows.length }}</span></h3>
        <ul class="today-list">
          <li v-for="r in b.rows" :key="r.key" :class="`tone-${r.tone}`">
            <input v-if="r.taskId && session.isOwner" type="checkbox" class="done-box" :aria-label="`Mark done: ${r.title}`" @change="finishRow(r, $event)" />
            <span v-else class="done-gap" aria-hidden="true"></span>
            <span class="kind">{{ r.kind }}</span>
            <span class="row-main">
              <router-link class="row-title" :to="r.to"><PortalIcon v-if="r.kind === 'Message'" name="mail" /><strong>{{ r.title }}</strong></router-link>
              <span v-if="r.sub" class="row-sub">{{ r.sub }}</span>
            </span>
            <span class="tag" :class="`tag-${r.tone}`">{{ r.when }}</span>
            <BaseButton v-if="r.noShowUid && session.isOwner" type="button" variant="secondary" :disabled="noShowBusy === r.noShowUid" @click="markNoShow(r)">No show<span class="sr-only">: {{ r.sub }}</span></BaseButton>
          </li>
        </ul>
      </div>
    </section>

    <section v-if="few.length || fewNote" class="panel few" aria-labelledby="few-h" role="group">
      <h2 id="few-h">Today's few</h2>
      <p class="hint">Up to 5 people from Contacts who are not on the pipeline, best fit first, then the oldest import. Nobody is added unless you choose. Anyone marked do not contact is left out.</p>
      <p v-if="fewNote" class="ok" role="status">{{ fewNote }}</p>
      <ul class="row-list">
        <li v-for="i in few" :key="i.organizationId">
          <span class="row-main">
            <span class="kind-line"><span v-if="i.fit" class="tag tag-soon">{{ i.fit }}</span></span>
            <router-link class="row-title" :to="{ name: 'organization', params: { id: i.organizationId } }"><strong>{{ i.name }}</strong></router-link>
            <span class="row-sub">{{ [i.contactName, i.source].filter(Boolean).join(' · ') }}</span>
          </span>
          <span v-if="session.isOwner" class="row-end flat-actions">
            <BaseButton type="button" variant="secondary" :disabled="fewBusy === i.organizationId" @click="addFew(i)" icon="plus" icon-only :title="`Add to New: ${i.name}`">Add to New<span class="sr-only">: {{ i.name }}</span></BaseButton>
          </span>
        </li>
      </ul>
      <div v-if="fewConfirm" class="confirm-limit" role="alertdialog" aria-labelledby="few-limit" @keydown.esc="fewConfirm = null">
        <p id="few-limit"><strong>New already holds {{ fewConfirm.current }} and the limit is {{ fewConfirm.limit }}.</strong> Add {{ fewConfirm.name }} anyway?</p>
        <BaseButton type="button" @click="addFew(few.find((x) => x.organizationId === fewConfirm!.id)!, true)" icon="plus">Add anyway</BaseButton>
        <BaseButton type="button" variant="secondary" @click="fewConfirm = null" icon="close">Cancel</BaseButton>
      </div>
    </section>

    <p v-if="drafts.length" class="note upcoming-link">
      <router-link :to="{ name: 'admin-email', query: { tab: 'drafts' } }">{{ drafts.length }} {{ drafts.length === 1 ? 'draft' : 'drafts' }} to review</router-link> in Email.
    </p>
    <p class="note upcoming-link">
      <router-link :to="{ name: 'admin-calendar', query: { view: 'upcoming' } }">{{ upcomingCount ? `${upcomingCount} more ${upcomingCount === 1 ? 'item' : 'items'} coming up` : 'See what is coming up' }}</router-link> in Calendar.
    </p>
  </template>
</template>

<style scoped>
.today-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .25rem 1rem; }
.today-head h2 { margin: 0; }
.today-counts { margin: 0; font-size: var(--text-caption); color: var(--muted); }
.band { margin-top: 1rem; }
.band-h { display: flex; align-items: center; gap: .5rem; margin: 0; font-size: var(--text-caption); font-weight: 700; color: var(--muted); }
.band-0 { color: var(--overdue-fg); }
.group-count { font-size: var(--text-caption); font-weight: 700; color: var(--muted); background: var(--ground); border: 1px solid var(--line); border-radius: 999px; padding: 0 .6rem; }
/* One dense list per band: a row is one line, with the type word, the title, the detail and the date or time. */
.today-list { margin: .25rem 0 0; padding: 0; list-style: none; border-top: 1px solid var(--line); }
.today-list > li { display: grid; grid-template-columns: 1.5rem 6.5rem minmax(0, 1fr) auto; align-items: center; gap: .25rem .75rem; min-height: 44px; padding: .375rem 0; border-bottom: 1px solid var(--line); }
.today-list .done-box { width: 1.25rem; height: 1.25rem; margin: 0; accent-color: var(--navy); cursor: pointer; }
.today-list .done-gap { display: block; }
.today-list .kind { font-size: var(--text-caption); font-weight: 700; color: var(--muted); }
.today-list > li.tone-overdue .kind { color: var(--overdue-fg); }
.today-list .row-main { min-width: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 .5rem; }
.today-list .row-title { display: inline-flex; align-items: center; min-height: 44px; min-width: 0; }
.today-list .row-sub { font-size: var(--text-caption); color: var(--muted); }
.today-list .tag { justify-self: end; white-space: nowrap; }
.today-health { margin-bottom: 1rem; }
.few { margin-top: 1rem; }
.upcoming-link { margin: 0 0 24px; }
.kind-line { display: flex; flex-wrap: wrap; align-items: center; gap: .25rem .5rem; }
.row-end { display: inline-flex; flex-wrap: wrap; gap: .5rem .75rem; align-items: center; justify-content: flex-end; }
@media (max-width: 40rem) {
  .today-list > li { grid-template-columns: 1.5rem minmax(0, 1fr) auto; }
  /* Row one: the type word and the date tag. Row two: the title. The checkbox sits beside both. */
  .today-list .done-box, .today-list .done-gap { grid-column: 1; grid-row: 1 / span 2; align-self: start; margin-top: .75rem; }
  .today-list .kind { grid-column: 2; grid-row: 1; }
  .today-list .tag { grid-column: 3; grid-row: 1; }
  .today-list .row-main { grid-column: 2 / 4; grid-row: 2; }
}
</style>
