<script setup lang="ts">
// The business health check on Today, drawn as one bar per area: open projects, open leads and tasks. Each bar splits
// into what is going well, what is neither, and what is worth a look, and every slice is named in the legend with its
// count, so colour never carries the meaning alone. Nothing is red and nothing is scored (lib/businessHealth.ts).
import { computed } from 'vue';
import PortalIcon from './PortalIcon.vue';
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
const summary = (t: HealthTile) => t.segments.filter((s) => s.count).map((s) => `${s.count} ${s.label.toLowerCase()}`).join(', ') || 'nothing yet';
</script>

<template>
  <section class="health" aria-labelledby="health-h">
    <h2 id="health-h">Business health</h2>
    <ul class="rows">
      <li v-for="t in tiles" :key="t.key" class="row">
        <div class="row-head">
          <p class="h-label"><span class="h-n">{{ t.count }}</span> {{ t.label.toLowerCase() }}</p>
          <router-link class="quiet-link" :to="{ name: t.to }">{{ t.linkText }}</router-link>
        </div>
        <div v-if="total(t)" class="bar" role="img" :aria-label="`${t.label}: ${summary(t)}`">
          <span v-for="s in t.segments.filter((x) => x.count)" :key="s.label" class="seg" :class="`seg-${s.tone}`" :style="{ flexGrow: s.count }"></span>
        </div>
        <div v-else class="bar bar-empty" aria-hidden="true"></div>
        <ul class="legend">
          <li v-for="s in t.segments.filter((x) => x.count)" :key="s.label"><span class="swatch" :class="`seg-${s.tone}`" aria-hidden="true"></span><strong>{{ s.count }}</strong> {{ s.label }}</li>
        </ul>
        <p v-if="t.good" class="h-line"><PortalIcon name="check" class="i-good" /><span><span class="h-kind">Going well: </span>{{ t.good }}</span></p>
        <p v-if="t.look" class="h-line"><PortalIcon name="flag" /><span><span class="h-kind">Worth a look: </span>{{ t.look }}</span></p>
        <p v-if="!t.good && !t.look" class="h-quiet">{{ t.count ? 'Nothing stands out right now.' : 'Nothing open right now.' }}</p>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.health { margin-bottom: 24px; }
.rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 1.25rem; }
.row { display: grid; gap: .5rem; padding: 0; border: 0; }
.row-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .25rem 1rem; }
.h-label { margin: 0; color: var(--navy); font-weight: 700; }
.h-n { font-family: var(--font-serif); font-weight: 600; font-size: var(--text-headline); line-height: 1.1; }
.bar { display: flex; gap: 3px; height: 1.25rem; }
.bar-empty { background: var(--line); border-radius: 999px; opacity: .6; }
.seg { min-width: 6px; border-radius: 999px; }
.seg-good { background: var(--done-fg); }
.seg-plain { background: var(--sea); }
.seg-look { background: var(--navy); }
.legend { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: .25rem 1.25rem; font-size: var(--text-ui); color: var(--navy); }
.legend li { display: flex; align-items: center; gap: .375rem; padding: 0; border: 0; }
.swatch { width: .75rem; height: .75rem; border-radius: 999px; flex: none; }
.h-line { margin: 0; display: flex; gap: .5rem; align-items: flex-start; font-size: var(--text-ui); }
.h-line :deep(.icon) { flex: none; width: 18px; height: 18px; margin-top: 2px; }
.h-line :deep(.i-good) { color: var(--done-fg); }
.h-kind { font-weight: 700; }
.h-quiet { margin: 0; color: var(--muted); font-size: var(--text-ui); }
</style>
