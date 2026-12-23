<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
import BaseTextarea from '../ui/BaseTextarea.vue';
import BaseButton from '../ui/BaseButton.vue';
// Staff: write and publish the "This week" note for one project, and read the earlier ones.
// The owner writes; the assistant only reads. Notes are never edited: a correction is a new note.
import { onMounted, ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import { formatDate } from '../lib/format';
import type { z } from 'zod';
import type { weeklyUpdateRecord } from '../contract';

const props = defineProps<{ projectId: string; canWrite: boolean }>();
type Note = z.infer<typeof weeklyUpdateRecord>;
const notes = ref<Note[] | null>(null);
const problem = ref('');
const busy = ref(false);
const form = ref({ summary: '', progress: '', nextMilestone: '', decisionsNeeded: '' });

onMounted(async () => {
  try {
    notes.value = (await adminApi.weeklyUpdates(props.projectId)).updates;
  } catch {
    problem.value = 'We could not load the notes. Please reload the page.';
  }
});

async function publish() {
  problem.value = '';
  if (!form.value.summary.trim()) return void (problem.value = 'Write the summary first.');
  busy.value = true;
  try {
    notes.value = (await adminApi.publishWeeklyUpdate(props.projectId, { ...form.value })).updates;
    form.value = { summary: '', progress: '', nextMilestone: '', decisionsNeeded: '' };
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.requirementFailed;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="weekly">
    <form v-if="canWrite" class="weekly-form" novalidate @submit.prevent="publish">
      <label>Summary
        <BaseTextarea v-model="form.summary" rows="3" maxlength="2000" :disabled="busy"></BaseTextarea>
      </label>
      <label>Progress (optional)
        <BaseTextarea v-model="form.progress" rows="2" maxlength="2000" :disabled="busy"></BaseTextarea>
      </label>
      <label>Next milestone (optional)
        <BaseTextarea v-model="form.nextMilestone" rows="2" maxlength="2000" :disabled="busy"></BaseTextarea>
      </label>
      <label>Decisions needed from the client (optional)
        <BaseTextarea v-model="form.decisionsNeeded" rows="2" maxlength="2000" :disabled="busy"></BaseTextarea>
      </label>
      <div class="button-row"><BaseButton type="submit" :disabled="busy" icon="send">Publish note</BaseButton></div>
    </form>
    <p v-else class="hint">Only the owner can publish a note. You can read the earlier ones here.</p>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-if="notes && !notes.length" class="hint">No notes yet. The client sees "This week" on Home once you publish one.</p>
    <ul v-if="notes?.length" class="weekly-list">
      <li v-for="n in notes" :key="n.id">
        <p class="row-sub">{{ formatDate(n.publishedAt) }}</p>
        <p class="weekly-text">{{ n.summary }}</p>
        <p v-if="n.progress" class="weekly-text"><strong>Progress:</strong> {{ n.progress }}</p>
        <p v-if="n.nextMilestone" class="weekly-text"><strong>Next milestone:</strong> {{ n.nextMilestone }}</p>
        <p v-if="n.decisionsNeeded" class="weekly-text"><strong>Decisions needed:</strong> {{ n.decisionsNeeded }}</p>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.weekly { display: grid; gap: 1rem; }
.weekly-form { display: grid; gap: .75rem; max-width: 36rem; }
.weekly-form textarea { width: 100%; }
.weekly-list { list-style: none; margin: 0; padding: 0; }
.weekly-list li { border-top: 1px solid var(--row-line); padding: .75rem 0; }
.weekly-text { margin: .25rem 0; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
