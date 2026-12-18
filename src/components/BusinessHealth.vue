<script setup lang="ts">
// The business health check on Today: one small ring per area (open projects, open leads, tasks), side by side. Each ring
// is a whole split into what is going well, what is neither, and what is worth a look. Rings suit this because every area
// is one whole in at most three parts; they are not for comparing areas, so each shows its own count in the middle. Every
// slice is named in the legend with its count, so colour never carries the meaning alone. Nothing is red or scored.
import { computed } from 'vue';
import { projectsTile, leadsTile, tasksTile, type HealthTile } from '../lib/businessHealth';
import type { CrmContactRow, ProjectOverviewRow } from '../contract';
import type { TaskLike } from '../lib/taskStats';

const props = defineProps<{
  projects: ProjectOverviewRow[];
  contacts: CrmContactRow[];
  tasks: (TaskLike & { doneAt?: string | null })[];
  today: string;
  dayOf: (iso: string) => string;
}>();
const tiles = computed(() => [projectsTile(props.projects), leadsTile(props.contacts, props.today, props.dayOf), tasksTile(props.tasks, props.today, props.dayOf)]);
const total = (t: HealthTile) => t.segments.reduce((n, s) => n + s.count, 0);
const R = 15.915; // circumference 100, so a slice's length is its percentage
const GAP = 1.2;
function arcs(t: HealthTile) {
  const sum = total(t);
  let at = 0;
  return t.segments.filter((s) => s.count).map((s) => {
    const len = (s.count / sum) * 100;
    const arc = { label: s.label, tone: s.tone, dash: `${Math.max(len - (sum > s.count ? GAP : 0), 0.5)} ${100 - Math.max(len - (sum > s.count ? GAP : 0), 0.5)}`, offset: -at };
    at += len;
    return arc;
  });
}
const summary = (t: HealthTile) => t.segments.filter((s) => s.count).map((s) => `${s.count} ${s.label.toLowerCase()}`).join(', ') || 'nothing yet';
</script>

<template>
  <section class="health" aria-labelledby="health-h">
    <h2 id="health-h">Business health</h2>
    <ul class="rings">
      <li v-for="t in tiles" :key="t.key" class="ring-cell">
        <svg class="ring" viewBox="0 0 36 36" role="img" :aria-label="`${t.label}: ${summary(t)}`">
          <circle cx="18" cy="18" :r="R" class="ring-bg" />
          <circle v-for="a in arcs(t)" :key="a.label" cx="18" cy="18" :r="R" class="ring-seg" :class="`seg-${a.tone}`" :stroke-dasharray="a.dash" :stroke-dashoffset="a.offset" transform="rotate(-90 18 18)" />
          <text x="18" y="20.5" text-anchor="middle" class="ring-n" aria-hidden="true">{{ t.count }}</text>
        </svg>
        <div class="ring-text">
          <p class="h-label"><router-link class="h-link" :to="{ name: t.to }">{{ t.label }}</router-link></p>
          <ul v-if="total(t)" class="legend">
            <li v-for="s in t.segments.filter((x) => x.count)" :key="s.label"><span class="swatch" :class="`seg-${s.tone}`" aria-hidden="true"></span><strong>{{ s.count }}</strong> {{ s.label }}</li>
          </ul>
          <p v-else class="h-quiet">Nothing open right now.</p>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.health { margin-bottom: 24px; }
.rings { list-style: none; margin: 0; padding: 0; display: grid; gap: 1rem 1.5rem; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); }
.ring-cell { display: flex; align-items: center; gap: .875rem; padding: 0; border: 0; }
.ring { width: 5.5rem; height: 5.5rem; flex: none; }
.ring-bg { fill: none; stroke: var(--line); stroke-width: 4.5; opacity: .6; }
.ring-seg { fill: none; stroke-width: 4.5; stroke-linecap: butt; }
.ring-seg.seg-good, .swatch.seg-good { stroke: var(--done-fg); background: var(--done-fg); }
.ring-seg.seg-plain, .swatch.seg-plain { stroke: var(--sea); background: var(--sea); }
.ring-seg.seg-look, .swatch.seg-look { stroke: var(--navy); background: var(--navy); }
.ring-n { font-family: var(--font-serif); font-weight: 600; font-size: 9px; fill: var(--navy); }
.h-label { margin: 0 0 .25rem; font-weight: 700; }
.h-link { color: var(--navy); }
.legend { list-style: none; margin: 0; padding: 0; display: grid; gap: .125rem; font-size: var(--text-ui); color: var(--navy); }
.legend li { display: flex; align-items: center; gap: .375rem; padding: 0; border: 0; }
.swatch { width: .75rem; height: .75rem; border-radius: 999px; flex: none; }
.h-quiet { margin: 0; color: var(--muted); font-size: var(--text-ui); }
</style>
