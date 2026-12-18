<script setup lang="ts">
// The status strip on Today: how today is going, how the week went, and one plain sentence. It only counts what was
// done (no streaks, no points), from the finish times tasks already carry.
import { computed } from 'vue';
import { taskStats, type TaskLike } from '../lib/taskStats';

const props = defineProps<{ tasks: (TaskLike & { doneAt?: string | null })[]; today: string; dayOf: (iso: string) => string; clientsWaiting: number }>();
const s = computed(() => taskStats(props.tasks, props.today, props.dayOf));
/** What is left for today: tasks due today or overdue. The ring fills as they are finished. */
const left = computed(() => s.value.overdue + s.value.dueToday);
const total = computed(() => left.value + s.value.doneToday);
const share = computed(() => (total.value ? s.value.doneToday / total.value : 0));
const R = 26;
const CIRC = 2 * Math.PI * R;
const max = computed(() => Math.max(1, ...s.value.perDay));
const LETTER = new Intl.DateTimeFormat('en-US', { weekday: 'narrow', timeZone: 'UTC' });
const letter = (d: string) => LETTER.format(new Date(`${d}T12:00:00Z`));
const line = computed(() => {
  const bits: string[] = [];
  bits.push(s.value.overdue ? `${s.value.overdue} overdue` : 'Nothing overdue');
  if (props.clientsWaiting) bits.push(`${props.clientsWaiting} ${props.clientsWaiting === 1 ? 'client is' : 'clients are'} waiting on you`);
  return `${bits.join('. ')}.`;
});
</script>

<template>
  <section class="strip panel" aria-label="Your status">
    <div class="ring-box">
      <svg class="ring" viewBox="0 0 64 64" role="img" :aria-label="total ? `${s.doneToday} of ${total} done today` : 'Nothing due today'">
        <circle cx="32" cy="32" :r="R" class="ring-bg" />
        <circle cx="32" cy="32" :r="R" class="ring-fg" :stroke-dasharray="`${share * CIRC} ${CIRC}`" transform="rotate(-90 32 32)" />
      </svg>
      <div>
        <p class="big">{{ total ? `${s.doneToday} of ${total}` : 'All clear' }}</p>
        <p class="small">{{ total ? 'done today' : 'nothing due today' }}</p>
      </div>
    </div>
    <div class="week">
      <p class="small"><strong>{{ s.doneWeek }}</strong> {{ s.doneWeek === 1 ? 'task' : 'tasks' }} finished in the last 7 days</p>
      <ul class="bars" aria-hidden="true">
        <li v-for="(n, i) in s.perDay" :key="s.days[i]">
          <span class="bar" :style="{ height: `${Math.max(n ? 12 : 3, (n / max) * 36)}px` }" :class="{ on: n > 0 }"></span>
          <span class="day">{{ letter(s.days[i]!) }}</span>
        </li>
      </ul>
      <p class="sr-only">Finished per day, oldest first: {{ s.perDay.join(', ') }}.</p>
    </div>
    <p class="status">{{ line }}</p>
  </section>
</template>

<style scoped>
.strip { display: grid; align-items: center; gap: 1rem 2rem; margin-bottom: 20px; grid-template-columns: 1fr; }
@media (min-width: 52rem) { .strip { grid-template-columns: auto auto 1fr; } }
.ring-box { display: flex; align-items: center; gap: .875rem; }
.ring { width: 64px; height: 64px; }
.ring-bg { fill: none; stroke: var(--line); stroke-width: 8; }
.ring-fg { fill: none; stroke: var(--done-fg); stroke-width: 8; stroke-linecap: round; transition: stroke-dasharray .4s ease; }
.big { margin: 0; font-family: var(--font-serif); font-weight: 600; font-size: var(--text-subtitle); color: var(--navy); }
.small { margin: 0; color: var(--muted); font-size: var(--text-ui); }
.week { display: grid; gap: .25rem; }
.bars { list-style: none; margin: 0; padding: 0; display: flex; align-items: flex-end; gap: .5rem; height: 54px; }
.bars li { display: grid; justify-items: center; gap: 2px; width: 1.25rem; padding: 0; border: 0; }
.bar { width: 100%; border-radius: 999px; background: var(--line); }
.bar.on { background: var(--done-fg); }
.day { font-size: var(--text-caption); color: var(--muted); }
.status { margin: 0; color: var(--navy); }
@media (prefers-reduced-motion: reduce) { .ring-fg { transition: none; } }
</style>
