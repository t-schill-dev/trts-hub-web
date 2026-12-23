<script setup lang="ts">
import { PROBLEMS } from '../../copy/problems';
import BaseInput from '../../ui/BaseInput.vue';
import BaseButton from '../../ui/BaseButton.vue';
import { useFormCheck } from '../../lib/formCheck';
import UpcomingList from '../../components/UpcomingList.vue';
import { useRoute, useRouter } from 'vue-router';
// Calendar: each staff member's own calendars, read in by a private iCal link.
// The page starts empty; "Link my calendar" walks through getting the link
// and pasting it. Links are secrets: they are typed into the box once, sent to
// the API, and never shown again. Cal.com calls show to everyone.
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { CalendarEvent, CalendarLink } from '../../contract';
import { site } from '../../config/site';
import '../../preview/preview.css';

const route = useRoute();
const router = useRouter();
/** Two views: the calendars and their events, or Upcoming (follow-ups, calls and client steps after today). */
const view = computed(() => (route.query.view === 'upcoming' ? 'upcoming' : 'calendar'));
const setView = (v: 'calendar' | 'upcoming') => router.replace({ query: v === 'upcoming' ? { view: 'upcoming' } : {} });

/** Validate on submit: buttons stay enabled and say what is missing. */
const check = useFormCheck();
const DAY = 24 * 60 * 60 * 1000;
const calendars = ref<CalendarLink[]>([]);
const events = ref<CalendarEvent[]>([]);
const unreadable = ref<string[]>([]);
const loading = ref(true);
const busy = ref(false);
const problem = ref('');
const setupOpen = ref(false);
const pasted = ref('');
const confirmRemoveId = ref<string | null>(null);

const from = new Date(Date.now() - 7 * DAY);
const to = new Date(Date.now() + 30 * DAY);

const dayKey = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: site.timeZone }).format(new Date(iso));
const dayLabel = (key: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: site.timeZone, weekday: 'long', month: 'long', day: 'numeric' }).format(
    new Date(`${key}T12:00:00Z`),
  );
const timeLabel = (iso: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: site.timeZone, hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

const grouped = computed(() => {
  const groups = new Map<string, CalendarEvent[]>();
  for (const e of events.value) {
    // An all-day event is a plain date (stored as midnight UTC), so it keeps its own date.
    const k = e.allDay ? e.startsAt.slice(0, 10) : dayKey(e.startsAt);
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
});
const hasCalendars = computed(() => calendars.value.length > 0);

async function load() {
  try {
    const r = await adminApi.calendarEvents(from.toISOString(), to.toISOString());
    calendars.value = r.calendars;
    events.value = r.events;
    unreadable.value = r.unreadable;
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load the calendar. Please reload.';
  } finally {
    loading.value = false;
  }
}
onMounted(load);

async function run(fn: () => Promise<unknown>, reload = true) {
  busy.value = true;
  problem.value = '';
  try {
    await fn();
    if (reload) await load();
  } catch (e) {
    problem.value = linkProblem(e);
  } finally {
    busy.value = false;
  }
}

// The API answers a link it cannot read with a reason, never with the link.
function linkProblem(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === 'feed_invalid') return 'That does not look like a calendar link. It should start with webcal:// or https:// and end in the calendar’s private address.';
    if (e.code === 'feed_unreachable') return 'We could not reach that calendar. Check the link is the calendar’s private iCal address and try again.';
    if (e.code === 'calendar_exists') return 'That calendar is already linked.';
    if (e.code === 'calendar_limit') return 'You can link up to 12 calendars. Remove one to add another.';
    return explain(e.code, e.field);
  }
  return PROBLEMS.weCouldNotSaveThat;
}

const addLink = () =>
  run(async () => {
    const url = pasted.value.trim();
    if (!url) return;
    await adminApi.calendarAddLink(url);
    pasted.value = '';
    setupOpen.value = false;
  });

const setShown = (c: CalendarLink, shown: boolean) =>
  run(() => adminApi.calendarUpdateLink(c.id, { shown }));

const removeLink = (c: CalendarLink) =>
  run(async () => {
    await adminApi.calendarRemoveLink(c.id);
    confirmRemoveId.value = null;
  });
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Calendar</h1>
      <p class="lead-line" role="status">
        {{ loading ? 'Loading…' : hasCalendars ? 'Your calendars and booked calls, next 30 days.' : 'No calendar linked yet.' }}
      </p>
    </div>
    <BaseButton v-if="hasCalendars" type="button" class="add-top" :disabled="busy" @click="setupOpen = !setupOpen" :icon="setupOpen ? 'close' : 'plus'">
      {{ setupOpen ? 'Close' : 'Add calendar' }}
    </BaseButton>
  </div>
  <nav class="view-pills glass-track" aria-label="Calendar views">
    <button type="button" class="glass-pill" :class="{ on: view === 'calendar' }" :aria-pressed="view === 'calendar'" @click="setView('calendar')">Calendar</button>
    <button type="button" class="glass-pill" :class="{ on: view === 'upcoming' }" :aria-pressed="view === 'upcoming'" @click="setView('upcoming')">Upcoming</button>
  </nav>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>

  <UpcomingList v-if="view === 'upcoming'" />

  <template v-if="!loading && view === 'calendar'">
    <!-- Empty state: nothing linked yet. -->
    <section v-if="!hasCalendars && !setupOpen" class="panel" aria-labelledby="empty-h">
      <h2 id="empty-h">Link calendar</h2>
      <p>
        Link your calendars here to see your appointments in the hub. Each calendar you link stays yours: the hub
        only reads it, and only you see it. Booked discovery calls from Cal.com show for everyone.
      </p>
      <BaseButton type="button" @click="setupOpen = true" icon="calendar" title="Connect a calendar so its events show here (read only)">Link calendar</BaseButton>
    </section>

    <!-- Guided setup: the steps, then a box for the link. -->
    <section v-if="setupOpen" class="panel" aria-labelledby="setup-h">
      <h2 id="setup-h">Link a calendar</h2>
      <p class="note">Do this once for each calendar. The link is private, like a password: do not share it, and it is not shown again once saved.</p>
      <ol class="steps">
        <li>
          <strong>Google Calendar (in a web browser):</strong> open Settings, choose the calendar under “Settings for my calendars,”
          then find “Secret address in iCal format” and copy it.
        </li>
        <li>
          <strong>iCloud calendar:</strong> open iCloud.com Calendar, choose Share next to the calendar, turn on
          “Public Calendar,” and copy the link.
        </li>
        <li>
          <strong>Paste it below</strong> (webcal:// or https:// both work). The hub checks it and names the calendar for you.
        </li>
      </ol>
      <form class="link-row" @submit.prevent="check.need('cal-link', !!pasted.trim(), 'Paste the calendar link first.', 'cal-link') && addLink()">
        <div class="link-field">
          <label for="cal-link">Calendar link</label>
          <BaseInput id="cal-link" v-model="pasted" type="password" autocomplete="off" spellcheck="false" maxlength="2000" />
        </div>
        <BaseButton type="submit" :disabled="busy" icon="check" title="Check this calendar link and connect it">Link</BaseButton>
      </form>
      <p v-if="check.missingFor('cal-link')" class="problem" role="alert">{{ check.missingFor('cal-link') }}</p>
    </section>

    <div v-if="hasCalendars" class="today-grid">
      <!-- Calendars: tick each one on or off. -->
      <section class="panel" aria-labelledby="cals-h">
        <h2 id="cals-h">My calendars</h2>
        <ul class="row-list">
          <li v-for="c in calendars" :key="c.id">
            <label class="task-row">
              <input type="checkbox" :checked="c.shown" :disabled="busy" @change="setShown(c, !c.shown)" />
              <span class="row-main">
                <strong>{{ c.name }}</strong>
                <span class="row-sub"><span class="tag" :class="c.shown ? 'tag-client' : 'tag-closed'">{{ c.shown ? 'Shown' : 'Hidden' }}</span>
                  {{ c.shown ? 'Its events appear in Coming up.' : 'Its events are left out of Coming up.' }}</span>
              </span>
            </label>
            <span v-if="confirmRemoveId !== c.id" class="row-actions">
              <BaseButton type="button" variant="danger" class="compact" :disabled="busy" @click="confirmRemoveId = c.id" icon="trash" icon-only title="Remove">Remove<span class="sr-only"> {{ c.name }}</span></BaseButton>
            </span>
            <span v-else class="row-actions">
              <BaseButton type="button" variant="danger" class="compact" :disabled="busy" @click="removeLink(c)" icon="trash">Yes, remove {{ c.name }}</BaseButton>
              <BaseButton type="button" variant="secondary" class="compact" :disabled="busy" @click="confirmRemoveId = null">Keep it</BaseButton>
            </span>
          </li>
        </ul>
        <p v-if="unreadable.length" class="problem" role="alert">
          We could not read these calendars: {{ unreadable.join(', ') }}. Remove one and link it again with a fresh link.
        </p>
        <BaseButton type="button" class="add-bottom" :disabled="busy" @click="setupOpen = !setupOpen" :icon="setupOpen ? 'close' : 'plus'">
          {{ setupOpen ? 'Close' : 'Add calendar' }}
        </BaseButton>
      </section>

      <!-- Events, grouped by day. -->
      <section class="panel" aria-labelledby="ev-h">
        <h2 id="ev-h">Last 7 days and next 30 days</h2>
        <p v-if="!events.length" class="note">Nothing in the last 7 days or the next 30.</p>
        <template v-for="[day, list] in grouped" :key="day">
          <h3>{{ dayLabel(day) }}</h3>
          <ul class="row-list">
            <li v-for="e in list" :key="e.id">
              <span class="row-main">
                <strong>{{ e.title }}</strong>
                <span class="row-sub">{{ e.source === 'booking' ? 'Cal.com call' : e.calendarName }}</span>
              </span>
              <span class="tag tag-soon">{{ e.allDay ? 'All day' : timeLabel(e.startsAt) }}</span>
            </li>
          </ul>
        </template>
      </section>
    </div>
  </template>
</template>

<style scoped>
/* On a phone "Add another calendar" sits under My calendars; from tablet width up it stays in the page head. */
.add-bottom { display: none; margin-top: 1rem; }
@media (max-width: 47.99rem) {
  .add-top { display: none; }
  .add-bottom { display: inline-flex; }
}
/* The field and its button share one row; the button sits level with the field, not the label. */
.link-row { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0 1rem; }
.link-field { flex: 1 1 18rem; }
.link-row button { margin-top: 0; }
@media (max-width: 40rem) {
  .link-row button { margin-top: 1rem; }
}
</style>
