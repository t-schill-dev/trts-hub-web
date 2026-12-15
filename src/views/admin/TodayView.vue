<script setup lang="ts">
import PortalIcon from '../../components/PortalIcon.vue';
import DailyBriefCard from '../../components/DailyBriefCard.vue';
import JobFlagsCard from '../../components/JobFlagsCard.vue';
import DraftsCard from '../../components/DraftsCard.vue';
import OutreachButton from '../../components/OutreachButton.vue';
import ClaudeReports from '../../components/ClaudeReports.vue';
import TasksPanel from '../../components/TasksPanel.vue';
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
import type { DailyBrief, JobFlag, StaffDraft, TodaysFewItem, overdueItem, CalendarEvent, CrmCall, CrmClientStep, CrmContactRow, CrmFollowUp, CrmTask } from '../../contract';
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

// The daily brief: a bonus, so Today still loads without it.
const brief = ref<{ brief: DailyBrief; emailOn: boolean } | null>(null);
onMounted(async () => {
  try {
    brief.value = await adminApi.dailyBrief();
  } catch {
    brief.value = null;
  }
});
// Drafts for the owner to review and send by hand (welcome after a Won deal, weekly client update). A bonus too.
const drafts = ref<StaffDraft[]>([]);
const draftBusy = ref('');
async function loadDrafts() {
  try {
    drafts.value = (await adminApi.staffDrafts()).drafts;
  } catch {
    drafts.value = [];
  }
}
onMounted(loadDrafts);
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
async function resolveDraft(id: string, status: 'sent' | 'discarded') {
  draftBusy.value = id;
  try {
    await adminApi.resolveDraft(id, status);
    drafts.value = drafts.value.filter((d) => d.id !== id);
    reloadTasks();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please try again.';
  } finally {
    draftBusy.value = '';
  }
}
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
  const s = clientSteps.value.length;
  if (!n && !c && !s) return 'Nothing needs you right now.';
  // Only the counts that are not zero, so the line stays short.
  const parts = [
    n && `${n} ${n === 1 ? 'follow-up' : 'follow-ups'} due`,
    c && `${c} ${c === 1 ? 'call' : 'calls'} today`,
    s && `${s} client ${s === 1 ? 'step' : 'steps'} for you to move`,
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

const hello = computed(() => greeting(new Date(), session.isOwner ? site.ownerFirstName : session.me?.displayName));
const dateLine = new Intl.DateTimeFormat('en-US', { timeZone: site.timeZone, weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());

/**
 * One ranked list of what to do next. Order: overdue (oldest first), today's
 * calls by time, then what is due today, then client steps waiting on you
 * with no date.
 */
type Row = {
  key: string; kind: string; title: string; sub: string; when: string;
  tone: 'overdue' | 'today' | 'soon' | 'waiting'; rank: number; sort: string;
  to: RouteLocationRaw; orgId: string;
};
const ranked = computed<Row[]>(() => {
  const rows: Row[] = [];
  const bucket = (on: string) => (followUp(on).tone === 'overdue' ? 0 : 2);
  for (const f of due.value) {
    rows.push({ key: `f-${f.dealId}`, kind: 'Follow-up', title: f.nextStep || 'Follow up', sub: `${f.organizationName} · ${STAGE_LABEL[f.stage]}`,
      when: followUp(f.followUpOn).text, tone: tone(f.followUpOn), rank: bucket(f.followUpOn), sort: f.followUpOn,
      to: { name: 'admin-contact', params: { id: f.organizationId } }, orgId: f.organizationId });
  }
  for (const k of todaysCalls.value) {
    rows.push({ key: `c-${k.uid}`, kind: 'Call', title: k.title, sub: k.organizationName, when: callTime(k.startsAt), tone: 'today',
      rank: 1, sort: k.startsAt, to: { name: 'admin-contact', params: { id: k.organizationId } }, orgId: k.organizationId });
  }
  for (const k of clientSteps.value) {
    const on = k.dueAt ? dayOf(k.dueAt) : null;
    if (on && followUp(on).tone === 'soon') continue; // later: listed under Coming up
    rows.push({ key: `s-${k.stepId}`, kind: 'Your move', title: (OWNER_MOVE[k.reason] ?? OWNER_MOVE.owner_step)(k.title), sub: k.organizationName,
      when: on ? followUp(on).text : 'No date', tone: on ? tone(on) : 'waiting', rank: on ? bucket(on) : 3, sort: on ?? '',
      to: { name: 'admin-client', params: { id: k.organizationId }, query: { tab: 'start' } }, orgId: k.organizationId });
  }
  // A client that is already in the Late list above is not listed a second time here.
  const late = new Set(overdue.value.map((o) => o.organizationId));
  return rows.filter((r) => !late.has(r.orgId)).sort((a, b) => a.rank - b.rank || a.sort.localeCompare(b.sort));
});
/** Later follow-ups, calls and client steps, by date. */
const comingUp = computed(() => {
  const rows: { key: string; title: string; sub: string; when: string; sort: string; to: RouteLocationRaw }[] = [];
  for (const f of later.value) rows.push({ key: `f-${f.dealId}`, title: f.nextStep || 'Follow up', sub: `Follow-up · ${f.organizationName}`,
    when: followUp(f.followUpOn).text, sort: f.followUpOn, to: { name: 'admin-contact', params: { id: f.organizationId } } });
  for (const k of laterCalls.value) rows.push({ key: `c-${k.uid}`, title: k.title, sub: `Call · ${k.organizationName}`,
    when: `${callDay(k.startsAt)}, ${callTime(k.startsAt)}`, sort: dayOf(k.startsAt), to: { name: 'admin-contact', params: { id: k.organizationId } } });
  for (const k of clientSteps.value) {
    const on = k.dueAt ? dayOf(k.dueAt) : null;
    if (on && followUp(on).tone === 'soon') rows.push({ key: `s-${k.stepId}`, title: (OWNER_MOVE[k.reason] ?? OWNER_MOVE.owner_step)(k.title), sub: `Your move · ${k.organizationName}`,
      when: followUp(on).text, sort: on, to: { name: 'admin-client', params: { id: k.organizationId }, query: { tab: 'start' } } });
  }
  return rows.sort((a, b) => a.sort.localeCompare(b.sort));
});
</script>

<template>
  <div class="page-head">
    <div>
      <h1>{{ hello }}</h1>
      <p class="lead-line" role="status">{{ dateLine }}. {{ loading ? 'Loading…' : summary }}</p>
    </div>
  </div>
  <nav class="quick-links" aria-label="Quick links">
    <router-link class="button-link secondary" :to="{ name: 'admin-projects', query: { status: 'you', sort: 'waiting' } }">What is waiting on you</router-link>
    <router-link class="button-link secondary" :to="{ name: 'admin-projects', query: { status: 'client' } }">What is waiting on clients</router-link>
    <router-link class="button-link secondary" :to="{ name: 'admin' }">Open a client</router-link>
  </nav>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>

  <template v-if="!loading">
    <JobFlagsCard v-if="jobFlags.length" :flags="jobFlags" :busy="jobBusy" @ack="ackJob" />

    <section v-if="overdue.length" class="panel" aria-labelledby="late">
      <h2 id="late">Late for 3 or more business days</h2>
      <p class="hint">These are with the client. They have had their one reminder; nothing more is emailed to them.</p>
      <ul class="row-list">
        <li v-for="(o, i) in overdue" :key="o.kind + o.targetId">
          <span class="row-main">
            <span class="kind-line"><span class="tag tag-overdue">{{ o.businessDaysOverdue }} business days late</span></span>
            <router-link class="row-title" :to="{ name: 'admin-client', params: { id: o.organizationId } }"><strong>{{ o.title }}</strong></router-link>
            <span class="row-sub">{{ o.organizationName }} · due {{ formatCalendarDate(o.dueOn) }}</span>
          </span>
          <span class="row-end">
            <router-link v-if="i === 0" class="button-link secondary" :to="{ name: 'admin-client', params: { id: o.organizationId } }"><PortalIcon name="external" />Open client<span class="sr-only">: {{ o.title }}</span></router-link>
            <router-link v-else class="quiet-link" :to="{ name: 'admin-client', params: { id: o.organizationId } }">Open client<span class="sr-only">: {{ o.title }}</span></router-link>
          </span>
        </li>
      </ul>
    </section>

    <section v-if="few.length || fewNote" class="panel" aria-labelledby="few-h">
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
          <span v-if="session.isOwner" class="row-end">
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

    <section class="panel do-next" aria-labelledby="next">
      <h2 id="next">Do next</h2>
      <p v-if="!ranked.length" class="note all-clear m-fade-in">All clear. Nothing is overdue or due today. What is coming up is below.</p>
      <template v-else>
        <p class="hint">Most urgent first: overdue, then today's calls by time, then what is due today.</p>
        <TransitionGroup tag="ol" name="m" class="row-list ranked">
          <li v-for="(r, i) in ranked" :key="r.key">
            <span class="rank" aria-hidden="true">{{ i + 1 }}</span>
            <span class="row-main">
              <span class="kind-line"><span class="kind">{{ r.kind }}</span><span class="tag" :class="`tag-${r.tone}`">{{ r.when }}</span></span>
              <router-link class="row-title" :to="r.to"><strong>{{ r.title }}</strong></router-link>
              <span v-if="r.sub" class="row-sub">{{ r.sub }}</span>
            </span>
            <span class="row-end">
              <router-link v-if="i === 0" class="button-link secondary" :to="r.to"><PortalIcon name="folder" />Open record<span class="sr-only">: {{ r.title }}</span></router-link>
              <router-link v-else class="quiet-link" :to="r.to">Open record<span class="sr-only">: {{ r.title }}</span></router-link>
            </span>
          </li>
        </TransitionGroup>
      </template>
    </section>

    <section v-if="tasks.length" class="panel" aria-labelledby="tasks-h">
      <h2 id="tasks-h">Messages to answer</h2>
      <ul class="row-list">
        <li v-for="t in tasks" :key="t.id">
          <span class="row-main">
            <strong class="row-title">{{ t.title }}</strong>
            <span class="row-sub">
              <template v-if="t.dueOn">Due {{ formatCalendarDate(t.dueOn) }}</template><template v-else>No due date</template>
              <template v-if="t.organizationName"> · {{ t.organizationName }}</template>
            </span>
          </span>
          <span class="row-end">
            <router-link class="quiet-link" :to="{ name: 'admin-inbox', query: { thread: taskLinks[t.id] } }">Open message<span class="sr-only">: {{ t.title }}</span></router-link>
            <BaseButton v-if="session.isOwner" type="button" variant="secondary" icon="check" @click="finishTask(t)">Done<span class="sr-only">: {{ t.title }}</span></BaseButton>
          </span>
        </li>
      </ul>
    </section>

    <TasksPanel :tasks="ownTasks" :contacts="taskContacts" :can-edit="session.isOwner" @changed="reloadTasks" />

    <OutreachButton v-if="session.isOwner" :is-owner="session.isOwner" @drafted="loadDrafts" />
    <ClaudeReports v-if="session.isOwner" @applied="loadDrafts" />

    <DraftsCard v-if="drafts.length" :drafts="drafts" :busy="draftBusy" :can-edit="session.isOwner" @resolve="resolveDraft" @opt-out="optOut" />

    <DailyBriefCard v-if="brief" :brief="brief.brief" :email-on="brief.emailOn" />

    <div class="today-grid">
      <section class="panel" aria-labelledby="web">
        <h2 id="web">New from your website</h2>
        <p v-if="!websiteLeads.length" class="note">No new inbound leads. People who reach out through your website or Cal.com show here until you contact them.</p>
        <ul v-else class="row-list">
          <li v-for="c in websiteLeads" :key="c.organizationId">
            <span class="row-main">
              <strong>{{ c.name }}</strong>
              <span class="row-sub">{{ [c.contactName !== c.name ? c.contactName : null, c.source].filter(Boolean).join(' · ') || 'Inbound lead' }}</span>
            </span>
            <router-link class="button-link secondary" :to="{ name: 'admin-contact', params: { id: c.organizationId } }"><PortalIcon name="eye" />Review lead<span class="sr-only">: {{ c.name }}</span></router-link>
          </li>
        </ul>
      </section>

      <section class="panel" aria-labelledby="up">
        <h2 id="up">Coming up</h2>
        <p v-if="!comingUp.length" class="note">Nothing scheduled after today. Set a follow-up date on a deal and it appears here.</p>
        <ul v-else class="row-list">
          <li v-for="r in comingUp" :key="r.key">
            <span class="row-main">
              <router-link :to="r.to"><strong>{{ r.title }}</strong></router-link>
              <span class="row-sub">{{ r.sub }}</span>
            </span>
            <span class="tag tag-soon">{{ r.when }}</span>
          </li>
        </ul>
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
        <p class="note"><router-link :to="{ name: 'admin-calendar' }">Open Calendar</router-link></p>
      </section>

    </div>
  </template>
</template>

<style scoped>
.do-next { margin-bottom: 24px; }
.ranked > li { display: grid; grid-template-columns: 2rem minmax(0, 1fr) auto; gap: .75rem 1rem; align-items: center; }
.rank {
  display: inline-flex; align-items: center; justify-content: center; width: 2rem; height: 2rem; border-radius: 999px;
  background: var(--ground); border: 1px solid var(--line); color: var(--navy); font-weight: 700; font-size: var(--text-ui);
}
.kind { font-size: var(--text-caption); font-weight: 700; color: var(--muted); text-transform: none; }
.kind-line { display: flex; flex-wrap: wrap; align-items: center; gap: .25rem .5rem; }
.row-title { align-self: flex-start; display: inline-flex; align-items: center; min-height: 44px; }
.quiet-link { display: inline-flex; align-items: center; min-height: 44px; padding: 0 .25rem; }
.row-end { display: inline-flex; flex-wrap: wrap; gap: .5rem .75rem; align-items: center; justify-content: flex-end; }
.row-end .button-link { margin: 0; }
@media (max-width: 40rem) {
  .ranked > li { grid-template-columns: 2rem minmax(0, 1fr); }
  .row-end { grid-column: 2; justify-content: flex-start; }
}
.quick-links { display: flex; flex-wrap: wrap; gap: .5rem; margin: 0 0 1rem; }
</style>
