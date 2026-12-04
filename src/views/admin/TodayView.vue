<script setup lang="ts">
import { useFormCheck } from '../../lib/formCheck';
// Today: what needs the owner now. Follow-ups come from the pipeline (open
// deals with a follow-up date); tasks are the owner's own to-dos. The assistant
// sees the same lists and changes nothing.
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { CalendarEvent, CrmCall, CrmClientStep, CrmFollowUp, CrmTask } from '../../contract';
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
  const calls = c ? `, ${c} ${c === 1 ? 'call' : 'calls'} today` : '';
  const steps = s ? `, ${s} client ${s === 1 ? 'step' : 'steps'} waiting on you` : '';
  return `${n} ${n === 1 ? 'follow-up' : 'follow-ups'} due, ${t} open ${t === 1 ? 'task' : 'tasks'}${calls}${steps}.`;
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
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Today</h1>
      <p class="lead-line" role="status">{{ loading ? 'Loading…' : summary }}</p>
    </div>
  </div>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>

  <template v-if="!loading">
    <div class="today-grid">
      <section class="panel" aria-labelledby="fu">
        <h2 id="fu">Follow-ups due</h2>
        <p v-if="!due.length" class="note">No follow-ups are due. Set a follow-up date on a deal and it appears here.</p>
        <ul v-else class="row-list">
          <li v-for="f in due" :key="f.dealId">
            <span class="row-main">
              <router-link :to="{ name: 'admin-contact', params: { id: f.organizationId } }"><strong>{{ f.nextStep || 'Follow up' }}</strong></router-link>
              <span class="row-sub">{{ f.organizationName }} · {{ STAGE_LABEL[f.stage] }}</span>
            </span>
            <span class="tag" :class="`tag-${tone(f.followUpOn)}`">{{ followUp(f.followUpOn).text }}</span>
          </li>
        </ul>
        <template v-if="later.length">
          <h3>Coming up</h3>
          <ul class="row-list">
            <li v-for="f in later" :key="f.dealId">
              <span class="row-main">
                <router-link :to="{ name: 'admin-contact', params: { id: f.organizationId } }"><strong>{{ f.nextStep || 'Follow up' }}</strong></router-link>
                <span class="row-sub">{{ f.organizationName }} · {{ STAGE_LABEL[f.stage] }}</span>
              </span>
              <span class="tag tag-soon">{{ followUp(f.followUpOn).text }}</span>
            </li>
          </ul>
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
        <p class="note"><router-link :to="{ name: 'admin-calendar' }">Open Calendar</router-link></p>
      </section>

      <section class="panel" aria-labelledby="cs">
        <h2 id="cs">Client steps waiting on you</h2>
        <p v-if="!clientSteps.length" class="note">No onboarding steps are waiting on you.</p>
        <ul v-else class="row-list">
          <li v-for="k in clientSteps" :key="k.stepId">
            <span class="row-main">
              <router-link :to="{ name: 'admin-client', params: { id: k.organizationId }, hash: '#steps-heading' }"><strong>{{ k.title }}</strong></router-link>
              <span class="row-sub">{{ k.organizationName }}</span>
            </span>
            <span v-if="k.dueAt" class="tag" :class="`tag-${tone(dayOf(k.dueAt))}`">{{ followUp(dayOf(k.dueAt)).text }}</span>
          </li>
        </ul>
      </section>

      <section class="panel" aria-labelledby="cl">
        <h2 id="cl">Calls</h2>
        <p v-if="!todaysCalls.length && !laterCalls.length" class="note">No calls booked. Calls booked through Cal.com show here.</p>
        <ul v-else class="row-list">
          <li v-for="k in [...todaysCalls, ...laterCalls]" :key="k.uid">
            <span class="row-main">
              <router-link :to="{ name: 'admin-contact', params: { id: k.organizationId } }"><strong>{{ k.title }}</strong></router-link>
              <span class="row-sub">{{ k.organizationName }}</span>
            </span>
            <span class="tag" :class="dayOf(k.startsAt) === todayKey() ? 'tag-today' : 'tag-soon'">{{ dayOf(k.startsAt) === todayKey() ? callTime(k.startsAt) : `${callDay(k.startsAt)}, ${callTime(k.startsAt)}` }}</span>
          </li>
        </ul>
      </section>

      <section class="panel" aria-labelledby="tk">
        <h2 id="tk">Tasks</h2>
        <p v-if="!tasks.length" class="note">No tasks yet.{{ session.isOwner ? ' Add one below.' : '' }}</p>
        <ul v-else class="row-list">
          <li v-for="t in tasks" :key="t.id">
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
