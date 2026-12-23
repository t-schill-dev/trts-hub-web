<script setup lang="ts">
// Scheduled jobs that need a look, on Today (the mail sync's flag shows on the Email tab). Shown only when something is flagged. Staff only: an amber mark with
// words, never red. "Failed" stays until someone presses Got it; "Not running" clears by itself when the job runs again.
import { computed } from 'vue';
import type { JobFlag } from '../contract';
import { formatDateTime } from '../lib/format';
import BaseButton from '../ui/BaseButton.vue';

const props = defineProps<{ flags: JobFlag[]; busy: string }>();
defineEmits<{ ack: [job: string] }>();

/** Plain names of the jobs. An unknown key is shown as it is. */
const JOB_LABEL: Record<string, string> = {
  team_alerts: 'Team message alerts',
  file_expiry: 'File expiry',
  payment_match: 'Payment matching',
  notification_emails: 'Event emails',
  reminders: 'Reminders',
  automations: 'Automations',
  daily_brief: 'Daily brief',
  weekly_drafts: 'Weekly update drafts',
  keep_awake: 'Keep-awake',
  mail_sync: 'Mail sync',
};
const label = (j: string) => JOB_LABEL[j] ?? j;
const rows = computed(() =>
  props.flags.map((f) => ({
    ...f,
    name: label(f.job),
    what: f.kind === 'silent' ? 'Not running' : f.running ? 'Failed, running again' : f.failuresInRow > 1 ? `Failed ${f.failuresInRow} times in a row` : 'Failed',
    since: f.kind === 'silent' ? (f.lastOkAt ? `Last ran ${formatDateTime(f.lastOkAt)}` : '') : f.lastFailedAt ? formatDateTime(f.lastFailedAt) : '',
  })),
);
</script>

<template>
  <section class="panel job-flags" aria-labelledby="job-flags-h">
    <h2 id="job-flags-h">Scheduled jobs that need a look</h2>
    <p class="hint">These run by themselves every few minutes. A job that failed stays here until you press Got it. The nightly backup is not listed: GitHub emails you if it fails.</p>
    <div class="data-wrap">
      <table class="data-table">
        <caption class="sr-only">Scheduled jobs that need a look</caption>
        <thead><tr><th scope="col">Job</th><th scope="col">What happened</th><th scope="col">When</th><th scope="col">Reason</th><th scope="col" class="shrink"><span class="sr-only">Action</span></th></tr></thead>
        <tbody>
          <tr v-for="r in rows" :key="r.job + r.kind">
            <th scope="row"><strong>{{ r.name }}</strong></th>
            <td><span class="tag tag-today">{{ r.what }}</span></td>
            <td>{{ r.since }}</td>
            <td class="cell-sub">{{ r.reason ?? '' }}</td>
            <td class="shrink">
              <BaseButton v-if="r.kind === 'failed'" type="button" variant="secondary" icon="check" :disabled="busy === r.job" @click="$emit('ack', r.job)">Got it<span class="sr-only">: {{ r.name }}</span></BaseButton>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
