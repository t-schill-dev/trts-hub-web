<script setup lang="ts">
import { useFormCheck } from '../../lib/formCheck';
// Today: what needs the owner now. Follow-ups come from the pipeline (open
// deals with a follow-up date); tasks are the owner's own to-dos. The assistant
// sees the same lists and changes nothing.
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { CalendarEvent, CrmCall, CrmClientStep, CrmContactRow, CrmFollowUp, CrmTask } from '../../contract';
import type { RouteLocationRaw } from 'vue-router';
import { greeting } from '../../copy/client';
import { site } from '../../config/site';
import { STAGE_LABEL, followUp } from '../../lib/crm';
import { useSession } from '../../stores/session';
import '../../preview/preview.css';

/** Validate on submit: buttons stay enabled and say what is missing. */
const check = useFormCheck();
const session = useSession();
const tasks = ref<CrmTask[]>([]);
const followUps = ref<CrmFollowUp[]>([]);
const calls = ref<CrmCall[]>([]);
const clientSteps = ref<CrmClientStep[]>([]);
const agenda = ref<CalendarEvent[]>([]);
const websiteLeads = ref<CrmContactRow[]>([]);
const loading = ref(true);
const problem = ref('');
const busy = ref(false);
const title = ref('');
const dueOn = ref('');

async function load() {
  try {
    const r = await adminApi.crmToday();
    tasks.value = r.tasks;
    followUps.value = r.followUps;
    calls.value = r.calls;
    clientSteps.value = r.clientSteps;
    // Linked calendars are a bonus here: if they cannot be read, Today still loads.
    // Booked Cal.com calls already have their own list below, so only calendar events show.
    try {
      const day = Date.now();
      const cal = await adminApi.calendarEvents(new Date(day - 12 * 3600_000).toISOString(), new Date(day + 36 * 3600_000).toISOString());
      agenda.value = cal.events.filter((e) => e.source === 'calendar' && (e.allDay ? e.startsAt.slice(0, 10) : dayOf(e.startsAt)) === todayKey());
    } catch {
      agenda.value = [];
    }
    // New from the website: inbound leads nobody has contacted yet. Also a bonus.
    try {
      websiteLeads.value = (await adminApi.crmContacts())
        .filter((c) => c.active && c.lifecycle === 'lead' && c.origin === 'inbound' && c.stage === 'to_contact')
        .sort((a, b) => (b.lastActivityAt ?? '').localeCompare(a.lastActivityAt ?? ''))
        .slice(0, 5);
    } catch {
      websiteLeads.value = [];
    }
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load Today. Please reload.';
  } finally {
    loading.value = false;
  }
}
onMounted(load);

async function run(fn: () => Promise<unknown>) {
  busy.value = true;
  problem.value = '';
  try {
    await fn();
    await load();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not save that. Please try again.';
  } finally {
    busy.value = false;
  }
}
const addTask = () =>
  run(async () => {
    if (!title.value.trim()) return;
    await adminApi.crmAddTask({ title: title.value.trim(), dueOn: dueOn.value || null });
    title.value = '';
    dueOn.value = '';
  });
const toggle = (t: CrmTask) => run(() => adminApi.crmSetTaskDone(t.id, !t.done));

const due = computed(() => followUps.value.filter((f) => ['overdue', 'today'].includes(followUp(f.followUpOn).tone)));
const later = computed(() => followUps.value.filter((f) => followUp(f.followUpOn).tone === 'soon'));
const openTasks = computed(() => tasks.value.filter((t) => !t.done).length);
const summary = computed(() => {
  const n = due.value.length;
  const t = openTasks.value;
  const c = todaysCalls.value.length;
  const s = clientSteps.value.length;
  if (!n && !t && !c && !s) return 'Nothing needs you right now.';
  // Only the counts that are not zero, so the line stays short.
  const parts = [
    n && `${n} ${n === 1 ? 'follow-up' : 'follow-ups'} due`,
    t && `${t} open ${t === 1 ? 'task' : 'tasks'}`,
    c && `${c} ${c === 1 ? 'call' : 'calls'} today`,
    s && `${s} client ${s === 1 ? 'step' : 'steps'} waiting on you`,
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
 * with no date. Tasks keep their Done checkbox here, beside Open record when they have a client.
 */
type Row = {
  key: string; kind: string; title: string; sub: string; when: string;
  tone: 'overdue' | 'today' | 'soon' | 'waiting'; rank: number; sort: string;
  to?: RouteLocationRaw; task?: CrmTask;
};
const ranked = computed<Row[]>(() => {
  const rows: Row[] = [];
  const bucket = (on: string) => (followUp(on).tone === 'overdue' ? 0 : 2);
  for (const f of due.value) {
    rows.push({ key: `f-${f.dealId}`, kind: 'Follow-up', title: f.nextStep || 'Follow up', sub: `${f.organizationName} · ${STAGE_LABEL[f.stage]}`,
      when: followUp(f.followUpOn).text, tone: tone(f.followUpOn), rank: bucket(f.followUpOn), sort: f.followUpOn,
      to: { name: 'admin-contact', params: { id: f.organizationId } } });
  }
  for (const k of todaysCalls.value) {
    rows.push({ key: `c-${k.uid}`, kind: 'Call', title: k.title, sub: k.organizationName, when: callTime(k.startsAt), tone: 'today',
      rank: 1, sort: k.startsAt, to: { name: 'admin-contact', params: { id: k.organizationId } } });
  }
  for (const t of dueTasks.value) {
    rows.push({ key: `t-${t.id}`, kind: 'Task', title: t.title, sub: t.organizationName ?? '', when: followUp(t.dueOn).text,
      tone: tone(t.dueOn), rank: bucket(t.dueOn!), sort: t.dueOn!, task: t,
      to: t.organizationId ? { name: 'admin-contact', params: { id: t.organizationId } } : undefined });
  }
  for (const k of clientSteps.value) {
    const on = k.dueAt ? dayOf(k.dueAt) : null;
    if (on && followUp(on).tone === 'soon') continue; // later: listed under Coming up
    rows.push({ key: `s-${k.stepId}`, kind: 'Client step', title: k.title, sub: k.organizationName,
      when: on ? followUp(on).text : 'Waiting on you', tone: on ? tone(on) : 'waiting', rank: on ? bucket(on) : 3, sort: on ?? '',
      to: { name: 'admin-client', params: { id: k.organizationId }, hash: '#steps-heading' } });
  }
  return rows.sort((a, b) => a.rank - b.rank || a.sort.localeCompare(b.sort));
});
/** Open tasks due today or earlier: they are in the ranked list, not repeated under Tasks. */
const dueTasks = computed(() => tasks.value.filter((t) => !t.done && t.dueOn && ['overdue', 'today'].includes(followUp(t.dueOn).tone)));
const otherTasks = computed(() => tasks.value.filter((t) => !dueTasks.value.includes(t)));
/** Later follow-ups, calls and client steps, by date. */
const comingUp = computed(() => {
  const rows: { key: string; title: string; sub: string; when: string; sort: string; to: RouteLocationRaw }[] = [];
  for (const f of later.value) rows.push({ key: `f-${f.dealId}`, title: f.nextStep || 'Follow up', sub: `Follow-up · ${f.organizationName}`,
    when: followUp(f.followUpOn).text, sort: f.followUpOn, to: { name: 'admin-contact', params: { id: f.organizationId } } });
  for (const k of laterCalls.value) rows.push({ key: `c-${k.uid}`, title: k.title, sub: `Call · ${k.organizationName}`,
    when: `${callDay(k.startsAt)}, ${callTime(k.startsAt)}`, sort: dayOf(k.startsAt), to: { name: 'admin-contact', params: { id: k.organizationId } } });
  for (const k of clientSteps.value) {
    const on = k.dueAt ? dayOf(k.dueAt) : null;
    if (on && followUp(on).tone === 'soon') rows.push({ key: `s-${k.stepId}`, title: k.title, sub: `Client step · ${k.organizationName}`,
      when: followUp(on).text, sort: on, to: { name: 'admin-client', params: { id: k.organizationId }, hash: '#steps-heading' } });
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
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>

  <template v-if="!loading">
    <section class="panel do-next" aria-labelledby="next">
      <h2 id="next">Do next</h2>
      <p v-if="!ranked.length" class="note">Nothing is overdue or due today. Coming up and your tasks are below.</p>
      <template v-else>
        <p class="hint">Most urgent first: overdue, then today's calls by time, then what is due today.</p>
        <ol class="row-list ranked">
          <li v-for="(r, i) in ranked" :key="r.key">
            <span class="rank" aria-hidden="true">{{ i + 1 }}</span>
            <span class="row-main">
              <span class="kind">{{ r.kind }}</span>
              <strong :style="r.task?.done ? 'text-decoration: line-through' : ''">{{ r.title }}</strong>
              <span v-if="r.sub" class="row-sub">{{ r.sub }}</span>
            </span>
            <span class="row-end">
              <span class="tag" :class="`tag-${r.tone}`">{{ r.when }}</span>
              <router-link v-if="r.to" class="button-link secondary" :to="r.to">Open record<span class="sr-only">: {{ r.title }}</span></router-link>
              <label v-if="r.task" class="task-row">
                <input type="checkbox" :checked="r.task.done" :disabled="busy || !session.isOwner" @change="toggle(r.task)" />
                Done<span class="sr-only">: {{ r.title }}</span>
              </label>
            </span>
          </li>
        </ol>
      </template>
    </section>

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
            <router-link class="button-link secondary" :to="{ name: 'admin-contact', params: { id: c.organizationId } }">Review lead<span class="sr-only">: {{ c.name }}</span></router-link>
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

      <section class="panel" aria-labelledby="tk">
        <h2 id="tk">Tasks</h2>
        <p v-if="!otherTasks.length" class="note">{{ dueTasks.length ? 'Your due tasks are in Do next.' : 'No tasks yet.' }}{{ session.isOwner ? ' Add one below.' : '' }}</p>
        <ul v-else class="row-list">
          <li v-for="t in otherTasks" :key="t.id">
            <label class="task-row">
              <input type="checkbox" :checked="t.done" :disabled="busy || !session.isOwner" @change="toggle(t)" />
              <span class="row-main">
                <strong :style="t.done ? 'text-decoration: line-through' : ''">{{ t.title }}</strong>
                <span v-if="t.organizationName" class="row-sub">{{ t.organizationName }}</span>
              </span>
            </label>
            <span v-if="t.dueOn && !t.done" class="tag" :class="`tag-${tone(t.dueOn)}`">{{ followUp(t.dueOn).text }}</span>
            <span v-else-if="t.done" class="tag tag-soon">Done</span>
          </li>
        </ul>
        <form v-if="session.isOwner" class="two-col" @submit.prevent="check.need('task', !!title.trim(), 'Type the task first.', 'task-title') && addTask()">
          <div><label for="task-title">New task</label><input id="task-title" v-model="title" maxlength="300" /></div>
          <div><label for="task-due">Due on (optional)</label><input id="task-due" v-model="dueOn" type="date" /></div>
          <div><button type="submit" :disabled="busy">Add task</button></div>
        </form>
        <p v-if="check.missingFor('task')" class="problem" role="alert">{{ check.missingFor('task') }}</p>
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
.row-end { display: inline-flex; flex-wrap: wrap; gap: .5rem .75rem; align-items: center; justify-content: flex-end; }
.row-end .button-link { margin: 0; }
.row-end .task-row { display: inline-flex; gap: .4rem; align-items: center; margin: 0; font-weight: 700; }
@media (max-width: 40rem) {
  .ranked > li { grid-template-columns: 2rem minmax(0, 1fr); }
  .row-end { grid-column: 2; justify-content: flex-start; }
}
</style>
