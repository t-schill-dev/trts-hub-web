<script setup lang="ts">
// Upcoming: what is dated after today, in groups: tomorrow, later this week, next week, later. Follow-ups, booked calls and
// client steps due soon. Read only; every row links to the record where the change is made.
import { computed, onMounted, ref } from 'vue';
import type { RouteLocationRaw } from 'vue-router';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import { STAGE_LABEL, followUp } from '../lib/crm';
import { upcomingGroup, UPCOMING_LABEL, UPCOMING_ORDER, type UpcomingGroup } from '../lib/upcoming';
import { site } from '../config/site';

type Row = { key: string; title: string; sub: string; when: string; sort: string; group: UpcomingGroup; to: RouteLocationRaw };
const rows = ref<Row[]>([]);
const loading = ref(true);
const problem = ref('');

const dayOf = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: site.timeZone }).format(new Date(iso));
const callWhen = (iso: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: site.timeZone, weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

onMounted(async () => {
  try {
    const r = await adminApi.crmToday();
    const today = dayOf(new Date().toISOString());
    const out: Row[] = [];
    const add = (row: Omit<Row, 'group'>, on: string) => {
      const group = upcomingGroup(on, today);
      if (group) out.push({ ...row, group });
    };
    for (const f of r.followUps) {
      add({ key: `f-${f.dealId}`, title: f.nextStep || 'Follow up', sub: `Follow-up · ${f.organizationName} · ${STAGE_LABEL[f.stage]}`,
        when: followUp(f.followUpOn).text, sort: f.followUpOn, to: { name: 'organization', params: { id: f.organizationId } } }, f.followUpOn);
    }
    for (const k of r.calls) {
      add({ key: `c-${k.uid}`, title: k.title, sub: `Call · ${k.organizationName}`, when: callWhen(k.startsAt), sort: k.startsAt,
        to: { name: 'organization', params: { id: k.organizationId } } }, dayOf(k.startsAt));
    }
    for (const k of r.clientSteps) {
      if (!k.dueAt) continue;
      add({ key: `s-${k.stepId}`, title: k.title, sub: `Your move · ${k.organizationName}`, when: followUp(dayOf(k.dueAt)).text, sort: dayOf(k.dueAt),
        to: { name: 'organization-project', params: { id: k.organizationId }, query: { step: k.stepId } } }, dayOf(k.dueAt));
    }
    rows.value = out;
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load what is coming up. Please reload.';
  } finally {
    loading.value = false;
  }
});

const groups = computed(() =>
  UPCOMING_ORDER.map((g) => ({ g, label: UPCOMING_LABEL[g], rows: rows.value.filter((r) => r.group === g).sort((a, b) => a.sort.localeCompare(b.sort)) }))
    .filter((x) => x.rows.length));
</script>

<template>
  <section class="panel upcoming" aria-labelledby="upcoming-h">
    <h2 id="upcoming-h">Upcoming</h2>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-else-if="loading" class="note">Loading…</p>
    <p v-else-if="!groups.length" class="note">Nothing is scheduled after today. Set a follow-up date on a deal and it appears here.</p>
    <template v-for="x in groups" :key="x.g">
      <h3>{{ x.label }}</h3>
      <ul class="row-list">
        <li v-for="r in x.rows" :key="r.key">
          <span class="row-main">
            <router-link :to="r.to"><strong>{{ r.title }}</strong></router-link>
            <span class="row-sub">{{ r.sub }}</span>
          </span>
          <span class="tag tag-soon">{{ r.when }}</span>
        </li>
      </ul>
    </template>
  </section>
</template>
