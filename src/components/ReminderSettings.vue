<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
import BaseSelect from '../ui/BaseSelect.vue';
// Staff: the per-item reminder switch for one client. Days before the due date, or Off.
// Only the owner changes it; the assistant reads. The client gets at most one gentle email per item.
import { onMounted, ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import { formatCalendarDate } from '../lib/format';
import type { z } from 'zod';
import type { reminderSettingItem } from '../contract';

const props = defineProps<{ organizationId: string; canWrite: boolean }>();
type Item = z.infer<typeof reminderSettingItem>;
const items = ref<Item[] | null>(null);
const problem = ref('');
const busy = ref(false);
const KIND: Record<Item['kind'], string> = { step: 'Step', action: 'Action', deliverable: 'Deliverable review' };
const CHOICES = [
  { value: '', label: 'Off' },
  { value: '1', label: '1 day before' },
  { value: '2', label: '2 days before' },
  { value: '3', label: '3 days before' },
  { value: '5', label: '5 days before' },
  { value: '7', label: '7 days before' },
];
onMounted(async () => {
  try {
    items.value = (await adminApi.reminderSettings(props.organizationId)).items;
  } catch {
    problem.value = 'We could not load the reminders. Please reload the page.';
  }
});
async function change(i: Item, value: string) {
  busy.value = true;
  problem.value = '';
  try {
    items.value = (await adminApi.setReminderDays({ kind: i.kind, targetId: i.id, days: value ? Number(value) : null })).items;
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.saveFailed;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="reminders">
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-if="items && !items.length" class="hint">Nothing with a due date is open for this client.</p>
    <ul v-if="items?.length" class="rem-list">
      <li v-for="i in items" :key="i.kind + i.id">
        <span class="rem-main">
          <strong>{{ i.title }}</strong>
          <span class="row-sub">{{ KIND[i.kind] }}<template v-if="i.dueOn"> · due {{ formatCalendarDate(i.dueOn) }}</template></span>
        </span>
        <label class="rem-pick">
          <span class="sr-only">Reminder for {{ i.title }}</span>
          <BaseSelect :value="i.days === null ? '' : String(i.days)" :disabled="busy || !canWrite" @change="change(i, ($event.target as HTMLSelectElement).value)">
            <option v-for="c in CHOICES" :key="c.value" :value="c.value">{{ c.label }}</option>
          </BaseSelect>
        </label>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.rem-list { list-style: none; margin: 0; padding: 0; }
.rem-list li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .35rem 1rem; align-items: center; padding: .6rem 0; border-top: 1px solid var(--row-line); }
.rem-list li:first-child { border-top: 0; }
.rem-main { display: grid; gap: .1rem; overflow-wrap: anywhere; }
</style>
