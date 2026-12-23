<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
// Reports Claude leaves through the connector. They wait here: nothing changes until the owner presses Apply.
import { ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import type { z } from 'zod';
import type { pendingReport } from '../contract';
type PendingReport = z.infer<typeof pendingReport>;
import BaseButton from '../ui/BaseButton.vue';

/** 'reports': only what waits for the owner's OK (Pipeline). 'switch': only the connector on/off (Settings). 'all': both. */
const props = withDefaults(defineProps<{ part?: 'all' | 'reports' | 'switch' }>(), { part: 'all' });
const emit = defineEmits<{ applied: [] }>();
const on = ref(false);
const reports = ref<PendingReport[]>([]);
const loaded = ref(false);
const busy = ref(false);
const problem = ref('');
const note = ref('');

const STATUS_TEXT: Record<string, string> = {
  drafted: 'Draft saved in Gmail', sent: 'Sent: moves to Contacted', replied: 'Replied: moves to Contacted', opted_out: 'Asked to stop: marked do not contact', bounced: 'Bounced: draft closed', skipped: 'Skipped: draft closed',
};
async function load() {
  try {
    const s = await adminApi.connector();
    on.value = s.connectorOn;
    reports.value = (await adminApi.pendingReports()).reports;
    loaded.value = true;
  } catch {
    reports.value = [];
  }
}
load();

async function flip(next: boolean) {
  problem.value = ''; note.value = '';
  try { on.value = (await adminApi.setConnector(next)).connectorOn; }
  catch (e) { problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.saveFailed; }
}
async function resolve(id: string, action: 'apply' | 'reject') {
  busy.value = true; problem.value = ''; note.value = '';
  try {
    const r = await adminApi.resolvePending(id, action);
    note.value = action === 'apply' ? `Report applied to ${r.applied} ${r.applied === 1 ? 'lead' : 'leads'}.` : 'Report set aside. Nothing changed.';
    await load();
    if (action === 'apply') emit('applied');
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.thatDidNotWorkPlease;
  } finally { busy.value = false; }
}
</script>

<template>
  <section v-if="loaded && props.part !== 'switch' && (props.part === 'reports' ? reports.length : on || reports.length)" class="panel" aria-labelledby="claude-reports-h">
    <h2 id="claude-reports-h">Waiting for your OK</h2>
    <p class="hint">
      Claude can read the leads you reserved and leave a status report. A report changes nothing until you apply it.
      The connector is {{ on ? 'on' : 'off' }}.
    </p>
    <template v-if="props.part === 'all'">
      <BaseButton v-if="on" type="button" variant="secondary" icon="ban" @click="flip(false)">Switch connector off</BaseButton>
      <BaseButton v-else type="button" variant="secondary" icon="check" @click="flip(true)">Switch connector on</BaseButton>
    </template>
    <p v-if="!reports.length" class="empty-note">Nothing is waiting.</p>
    <ul class="quiet-list">
      <li v-for="r in reports" :key="r.id">
        <div>
          <strong>Report from {{ r.source }}</strong>
          <span class="row-sub">{{ new Date(r.createdAt).toLocaleString() }}</span>
          <ul>
            <li v-for="it in r.items" :key="it.organizationId">
              <strong>{{ it.organizationName }}</strong>
              <span class="row-sub">{{ STATUS_TEXT[it.status] ?? it.status }}{{ it.note ? ` · ${it.note}` : '' }}</span>
            </li>
          </ul>
          <div class="row-actions">
            <BaseButton type="button" :disabled="busy" icon="check" @click="resolve(r.id, 'apply')">Apply report</BaseButton>
            <BaseButton type="button" variant="secondary" :disabled="busy" icon="close" @click="resolve(r.id, 'reject')">Set aside</BaseButton>
          </div>
        </div>
      </li>
    </ul>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-if="note" class="note" role="status">{{ note }}</p>
  </section>
  <section v-else-if="loaded && props.part !== 'reports'" class="panel" aria-labelledby="claude-off-h">
    <h2 id="claude-off-h">Claude connector</h2>
    <p class="hint">{{ on ? 'On. Your Claude chat can read the leads you reserved and leave a report for your OK. A report changes nothing until you apply it, on the Pipeline page.' : 'Off. When on, your Claude chat can read reserved leads and leave a report on the Pipeline page for your OK.' }}</p>
    <BaseButton v-if="on" type="button" variant="secondary" icon="ban" @click="flip(false)">Switch connector off</BaseButton>
    <BaseButton v-else type="button" variant="secondary" icon="check" @click="flip(true)">Switch connector on</BaseButton>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  </section>
</template>

<style scoped>
.quiet-list { list-style: none; margin: 0; padding: 0; }
.quiet-list li { padding: .5rem 0; border-bottom: 1px solid var(--line); display: grid; gap: 2px; }
</style>
