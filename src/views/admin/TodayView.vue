<script setup lang="ts">
import PortalIcon from '../../components/PortalIcon.vue';
import JobFlagsCard from '../../components/JobFlagsCard.vue';
import TasksPanel from '../../components/TasksPanel.vue';
import BusinessHealth from '../../components/BusinessHealth.vue';
import { sortByUrgency } from '../../lib/taskStats';
import BaseButton from '../../ui/BaseButton.vue';
// Today: what needs the owner now, read only. Every row links to the record
// where the change is made. Follow-ups come from the pipeline (open deals with
// a follow-up date); client steps, calls and calendar events are listed too.
// A task made from a client message in the Inbox is listed under "Messages to answer" with a link back to the
// message. Every other open task is listed under "Your tasks", where the owner can also add one.
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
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
const tasks = ref<CrmTask[]>([]);
/** Open tasks that did not come from a message, and the contacts the owner can attach one to. */
const ownTasks = ref<CrmTask[]>([]);
const taskContacts = ref<{ id: string; name: string }[]>([]);
/** Open tasks that came from a client message: task id to the conversation it leads back to. */
const taskLinks = ref<Record<string, string>>({});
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
      const links = Object.fromEntries((await adminApi.inboxTaskLinks()).links.map((l) => [l.taskId, l.projectId]));
      taskLinks.value = links;
      tasks.value = r.tasks.filter((t) => !t.done && links[t.id]);
      ownTasks.value = r.tasks.filter((t) => !t.done && !links[t.id]);
    } catch {
      taskLinks.value = {};
      tasks.value = [];
      ownTasks.value = r.tasks.filter((t) => !t.done);
    }
    // Linked calendars are a bonus here: if they cannot be read, Today still loads.
    // Booked Cal.com calls already have their own list below, so only calendar events show.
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
/** After a task is added or finished: read the task lists again. */
async function reloadTasks() {
  try {
    const r = await adminApi.crmToday();
    const links = taskLinks.value;
    tasks.value = r.tasks.filter((t) => !t.done && links[t.id]);
    ownTasks.value = r.tasks.filter((t) => !t.done && !links[t.id]);
    await loadOverview();
  } catch {
    /* the list stays as it was */
  }
}
async function finishTask(t: CrmTask) {
  try {
    await adminApi.crmSetTaskDone(t.id, true);
    tasks.value = tasks.value.filter((x) => x.id !== t.id);
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please try again.';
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
const jobFlags = ref<JobFlag[]>([]);
const jobBusy = ref('');
onMounted(async () => {
  try {
    jobFlags.value = (await adminApi.jobFlags()).flags;
  } catch {
    jobFlags.value = [];
  }
});
async function ackJob(job: string) {
  jobBusy.value = job;
  try {
    jobFlags.value = (await adminApi.ackJobFlag(job)).flags;
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please try again.';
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
const callDay = (iso: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: site.timeZone, weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(iso));
const todayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: site.timeZone }).format(new Date());
const todaysCalls = computed(() => calls.value.filter((k) => dayOf(k.startsAt) === todayKey()));
const laterCalls = computed(() => calls.value.filter((k) => dayOf(k.startsAt) > todayKey()));
const tone = (on: string | null) => { const t = followUp(on).tone; return t === 'none' ? 'soon' : t; };

/** Today shows only the most urgent few of each kind; the full lists are one link away. */
const CAP = 4;
const clientsShown = computed(() => clientRows.value.slice(0, CAP));
const pipelineShown = computed(() => contactRows.value.slice(0, CAP));
const messageTasksShown = computed(() => sortByUrgency(tasks.value, todayKey()).slice(0, CAP));
const ownTasksShown = computed(() => sortByUrgency(ownTasks.value, todayKey()).slice(0, CAP));
const tasksTotal = computed(() => tasks.value.length + ownTasks.value.length);
const tasksShownCount = computed(() => messageTasksShown.value.length + ownTasksShown.value.length);

const hello = computed(() => greeting(new Date(), session.isOwner ? site.ownerFirstName : session.me?.displayName));
const dateLine = new Intl.DateTimeFormat('en-US', { timeZone: site.timeZone, weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());

type Row = {
  key: string; kind: string; title: string; sub: string; when: string;
  tone: 'overdue' | 'today' | 'soon' | 'waiting'; rank: number; sort: string;
  to: RouteLocationRaw; orgId: string;
};
const byUrgency = (a: Row, b: Row) => a.rank - b.rank || a.sort.localeCompare(b.sort);
const bucket = (on: string) => (followUp(on).tone === 'overdue' ? 0 : 2);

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
    keep({ key: `s-${k.stepId}`, kind: 'Your move', title: (OWNER_MOVE[k.reason] ?? OWNER_MOVE.owner_step)(k.title), sub: k.organizationName,
      when: on ? followUp(on).text : 'No date', tone: on ? tone(on) : 'waiting', rank: on ? bucket(on) : 3, sort: on ?? '',
      to: { name: 'admin-client', params: { id: k.organizationId }, query: { step: k.stepId } }, orgId: k.organizationId });
  }
  for (const o of overdue.value) {
    if (best.has(o.organizationId)) continue;
    const query = o.kind === 'step' ? { step: o.targetId } : o.kind === 'round' ? { deliverable: o.targetId } : {};
    keep({ key: `late-${o.kind}-${o.targetId}`, kind: 'With the client', title: o.title, sub: `${o.organizationName} · due ${formatCalendarDate(o.dueOn)}`,
      when: `${o.businessDaysOverdue} business days late`, tone: 'overdue', rank: 0, sort: o.dueOn,
      to: { name: 'admin-client', params: { id: o.organizationId }, query }, orgId: o.organizationId });
  }
  return [...best.values()].sort(byUrgency);
});
/** Contacts: follow-ups due, today's calls and new website leads, most urgent first. */
const contactRows = computed<Row[]>(() => {
  const rows: Row[] = [];
  for (const f of due.value) {
    rows.push({ key: `f-${f.dealId}`, kind: 'Follow-up', title: f.nextStep || 'Follow up', sub: `${f.organizationName} · ${STAGE_LABEL[f.stage]}`,
      when: followUp(f.followUpOn).text, tone: tone(f.followUpOn), rank: bucket(f.followUpOn), sort: f.followUpOn,
      to: { name: 'admin-contact', params: { id: f.organizationId } }, orgId: f.organizationId });
  }
  for (const k of todaysCalls.value) {
    rows.push({ key: `c-${k.uid}`, kind: 'Call', title: k.title, sub: k.organizationName, when: callTime(k.startsAt), tone: 'today',
      rank: 1, sort: k.startsAt, to: { name: 'admin-contact', params: { id: k.organizationId } }, orgId: k.organizationId });
  }
  for (const c of websiteLeads.value) {
    rows.push({ key: `lead-${c.organizationId}`, kind: 'New lead', title: c.name,
      sub: [c.contactName !== c.name ? c.contactName : null, c.source].filter(Boolean).join(' · ') || 'Inbound lead', when: 'Not contacted yet', tone: 'waiting',
      rank: 3, sort: '', to: { name: 'admin-contact', params: { id: c.organizationId } }, orgId: c.organizationId });
  }
  return rows.sort(byUrgency);
});
/** Message tasks as rows, so they rank with the client and pipeline items in Do next. */
const messageRows = computed<Row[]>(() => tasks.value.map((t) => {
  const on = t.dueOn ?? null;
  return { key: `m-${t.id}`, kind: 'Message', title: t.title, sub: t.organizationName ?? 'Client message',
    when: on ? followUp(on).text : 'No due date', tone: on ? tone(on) : 'waiting', rank: on ? bucket(on) : 3, sort: on ?? '',
    to: { name: 'admin-inbox', query: { thread: taskLinks.value[t.id] } }, orgId: '' };
}));
/** Do next: the most urgent items from Clients, Pipeline and Messages in one ranked list. The full lists follow below. */
const DO_NEXT_MAX = 8;
const doNext = computed(() => [...clientRows.value, ...contactRows.value, ...messageRows.value].sort(byUrgency));
const doNextShown = computed(() => doNext.value.slice(0, DO_NEXT_MAX));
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

    <section class="do-next panel" aria-labelledby="next-h">
      <h2 id="next-h">Do next</h2>
      <p v-if="!doNext.length" class="note all-clear m-fade-in">Nothing is waiting on you in Clients, the pipeline or messages.</p>
      <template v-else>
        <p class="hint">Most urgent first. Open an item to act on it where it lives.</p>
        <ol class="do-next-list">
          <li v-for="(r, i) in doNextShown" :key="r.key" :class="[`tone-${r.tone}`, { 'is-top': i === 0 }]">
            <span class="row-main">
              <span class="kind-line"><span class="kind">{{ r.kind }}</span><span class="tag" :class="`tag-${r.tone}`">{{ r.when }}</span></span>
              <router-link class="row-title" :to="r.to"><strong>{{ r.title }}</strong></router-link>
              <span v-if="r.sub" class="row-sub">{{ r.sub }}</span>
            </span>
          </li>
        </ol>
        <p v-if="doNext.length > doNextShown.length" class="see-all">Showing {{ doNextShown.length }} of {{ doNext.length }}. The rest are in the lists below.</p>
      </template>
    </section>

    <section v-if="agenda.length" class="panel" aria-labelledby="ag">
      <h2 id="ag">On my calendar today</h2>
      <ul class="row-list">
        <li v-for="e in agenda" :key="e.id">
          <span class="row-main">
            <strong>{{ e.title }}</strong>
            <span class="row-sub">{{ e.calendarName }}</span>
          </span>
          <span class="tag tag-today">{{ e.allDay ? 'All day' : callTime(e.startsAt) }}</span>
        </li>
      </ul>
    </section>

    <BusinessHealth :projects="healthProjects" :contacts="healthContacts" :invoices="healthInvoices" :today="todayKey()" :day-of="dayOf" />

    <section class="attention" aria-labelledby="attn-h">
    <h2 id="attn-h">These tasks need your attention</h2>
    <div class="today-cols">
    <section class="today-col" aria-labelledby="clients-h">
      <h3 id="clients-h" class="group-h">Clients <span class="group-count">{{ clientRows.length }}</span></h3>
      <p v-if="!clientRows.length" class="note all-clear m-fade-in">No client is waiting on you.</p>
      <ol v-else class="row-list ranked">
        <li v-for="r in clientsShown" :key="r.key">
          <span class="row-main">
            <span class="kind-line"><span class="kind">{{ r.kind }}</span><span class="tag" :class="`tag-${r.tone}`">{{ r.when }}</span></span>
            <router-link class="row-title" :to="r.to"><strong>{{ r.title }}</strong></router-link>
            <span v-if="r.sub" class="row-sub">{{ r.sub }}</span>
          </span>
        </li>
      </ol>
      <p v-if="clientRows.length > clientsShown.length" class="see-all"><router-link :to="{ name: 'admin-projects', query: { status: 'you', sort: 'waiting' } }">See all {{ clientRows.length }} clients waiting on you</router-link></p>
    </section>

    <section class="today-col" aria-labelledby="contacts-h">
      <h3 id="contacts-h" class="group-h">Pipeline <span class="group-count">{{ contactRows.length }}</span></h3>
      <p v-if="!contactRows.length" class="note all-clear m-fade-in">No follow-ups, calls or new leads are due in the pipeline.</p>
      <ol v-else class="row-list ranked">
        <li v-for="r in pipelineShown" :key="r.key">
          <span class="row-main">
            <span class="kind-line"><span class="kind">{{ r.kind }}</span><span class="tag" :class="`tag-${r.tone}`">{{ r.when }}</span></span>
            <router-link class="row-title" :to="r.to"><strong>{{ r.title }}</strong></router-link>
            <span v-if="r.sub" class="row-sub">{{ r.sub }}</span>
          </span>
        </li>
      </ol>
      <p v-if="contactRows.length > pipelineShown.length" class="see-all"><router-link :to="{ name: 'admin-pipeline' }">Open the pipeline ({{ contactRows.length }} items)</router-link></p>
    </section>

    <section class="today-col" aria-labelledby="tasks-group-h">
      <h3 id="tasks-group-h" class="group-h"><router-link class="group-link" :to="{ name: 'admin-tasks' }">Tasks</router-link> <span class="group-count">{{ tasksTotal }}</span></h3>
      <div v-if="tasks.length" class="msg-tasks" aria-labelledby="tasks-h" role="group">
        <h4 id="tasks-h">Messages to answer</h4>
        <ul class="row-list">
          <li v-for="t in messageTasksShown" :key="t.id">
            <span class="row-main">
              <router-link class="row-title" :to="{ name: 'admin-inbox', query: { thread: taskLinks[t.id] } }"><PortalIcon name="mail" /><strong>{{ t.title }}</strong></router-link>
              <span class="row-sub">
                <template v-if="t.dueOn">Due {{ formatCalendarDate(t.dueOn) }}</template><template v-else>No due date</template>
                <template v-if="t.organizationName"> · {{ t.organizationName }}</template>
              </span>
            </span>
          </li>
        </ul>
      </div>
      <p v-if="tasksTotal > tasksShownCount" class="see-all"><router-link :to="{ name: 'admin-tasks' }">See all {{ tasksTotal }} tasks</router-link></p>
      <TasksPanel compact :tasks="ownTasksShown" :contacts="taskContacts" :can-edit="session.isOwner" @changed="reloadTasks" />
    </section>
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
              <router-link class="row-title" :to="{ name: 'admin-contact', params: { id: i.organizationId } }"><strong>{{ i.name }}</strong></router-link>
              <span class="row-sub">{{ [i.contactName, i.source].filter(Boolean).join(' · ') }}</span>
            </span>
            <span v-if="session.isOwner" class="row-end flat-actions">
              <BaseButton type="button" variant="secondary" :disabled="fewBusy === i.organizationId" @click="addFew(i)" icon="plus">Add to New<span class="sr-only">: {{ i.name }}</span></BaseButton>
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
.today-cols { display: grid; gap: 1.25rem; grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr)); align-items: start; margin-bottom: 24px; }
.today-col { margin: 0; min-width: 0; }
.msg-tasks { margin-bottom: 1rem; }
.attention { margin-bottom: 24px; }
.attention .today-cols { margin-bottom: 0; }
.see-all { margin: .75rem 0 0; }
.msg-tasks h4 { margin: 0 0 .5rem; font-size: var(--text-ui); color: var(--muted); }
.group-link { color: inherit; text-decoration: none; }
.group-link:hover { text-decoration: underline; }
.group-h { display: flex; align-items: center; gap: .5rem; }
.group-count { font-size: var(--text-caption); font-weight: 700; color: var(--muted); background: var(--ground); border: 1px solid var(--line); border-radius: 999px; padding: 0 .6rem; }
.few { margin-top: 1rem; }
.upcoming-link { margin: 0 0 24px; }
.today-col .row-list, .today-col :deep(.tasks-compact .row-list) { display: grid; gap: .625rem; margin: 0; padding: 0; list-style: none; }
.today-col :deep(.task-add) { margin-top: .625rem; }
/* Each item is its own rounded tile, so it reads apart from the next one. */
.today-col .row-list > li, .today-col :deep(.tasks-compact .row-list > li), .today-col :deep(.task-add) { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .25rem .75rem; background: var(--white); border: 1px solid var(--line); border-radius: var(--radius-panel); padding: .75rem 1rem; }
.today-col .row-main { flex: 1 1 10rem; min-width: 0; }
.kind { font-size: var(--text-caption); font-weight: 700; color: var(--muted); text-transform: none; }
.kind-line { display: flex; flex-wrap: wrap; align-items: center; gap: .25rem .5rem; }
.row-title { align-self: flex-start; display: inline-flex; align-items: center; min-height: 44px; }
.row-end { display: inline-flex; flex-wrap: wrap; gap: .5rem .75rem; align-items: center; justify-content: flex-end; }
/* Do next: one ranked list. The left edge carries the urgency; the top item is larger and sits on white. */
.do-next { margin-bottom: 24px; }
.do-next .hint { margin: .25rem 0 0; }
.do-next-list { display: grid; gap: .5rem; margin: .875rem 0 0; padding: 0; list-style: none; }
.do-next-list > li { position: relative; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .25rem .75rem; background: var(--ground); border: 1px solid var(--line); border-radius: var(--radius-panel); padding: .75rem 1rem .75rem 1.25rem; }
.do-next-list > li::before { content: ""; position: absolute; left: 0; top: 10px; bottom: 10px; width: 4px; background: var(--line); }
.do-next-list > li.tone-overdue::before { background: var(--overdue-fg); }
.do-next-list > li.tone-today::before { background: var(--waiting-fg); }
.do-next-list > li.is-top { background: var(--white); padding-block: 1rem; }
.do-next-list > li.is-top::before { top: 14px; bottom: 14px; background: var(--navy); }
.do-next-list > li.is-top .row-title strong { font-size: var(--text-subtitle); }
/* The whole row is the target, so the item is easy to hit on a phone. */
.do-next-list .row-title::after { content: ""; position: absolute; inset: 0; }
.do-next-list .row-main { flex: 1 1 12rem; min-width: 0; }
</style>
