<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
import BaseInput from '../ui/BaseInput.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseButton from '../ui/BaseButton.vue';
// Your tasks on Today: every open task that is not a message to answer (those have their own list), with a quick
// "Add task" form for the owner (title, optional due date, optional contact) and a Done button on each row.
// The assistant sees the list and cannot change it. The list is a compact table (src/ui/lists.css).
import { computed, ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import SortTh from './SortTh.vue';
import { compareValues, useColumnSort } from '../lib/useColumnSort';
import { formatCalendarDate } from '../lib/format';
import type { CrmTask } from '../contract';

const props = defineProps<{ tasks: CrmTask[]; contacts: { id: string; name: string }[]; canEdit: boolean; compact?: boolean }>();
const emit = defineEmits<{ changed: [] }>();

const title = ref('');
const dueOn = ref('');
const organizationId = ref('');
const busy = ref(false);
const problem = ref('');
const notice = ref('');
const titleInput = ref<InstanceType<typeof BaseInput> | null>(null);

const visible = computed(() => props.canEdit || props.tasks.length > 0);
const sort = useColumnSort<'task' | 'contact' | 'due'>();
const sortedTasks = computed(() => {
  const k = sort.key.value;
  if (!k) return props.tasks;
  const val = (t: CrmTask) => (k === 'task' ? t.title : k === 'contact' ? t.organizationName : t.dueOn);
  return props.tasks.map((t, i) => ({ t, i })).sort((a, b) => compareValues(val(a.t), val(b.t), sort.dir.value) || a.i - b.i).map((x) => x.t);
});

async function add() {
  problem.value = '';
  notice.value = '';
  if (!title.value.trim()) {
    problem.value = PROBLEMS.typeWhatTheTaskIs;
    titleInput.value?.focus?.();
    return;
  }
  busy.value = true;
  try {
    await adminApi.crmAddTask({ title: title.value.trim(), dueOn: dueOn.value || null, organizationId: organizationId.value || null });
    notice.value = `Added: ${title.value.trim()}`;
    title.value = '';
    dueOn.value = '';
    organizationId.value = '';
    emit('changed');
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.saveFailed;
  } finally {
    busy.value = false;
  }
}

async function finish(t: CrmTask) {
  problem.value = '';
  notice.value = '';
  try {
    await adminApi.crmSetTaskDone(t.id, true);
    notice.value = `Done: ${t.title}`;
    emit('changed');
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.saveFailed;
  }
}
</script>

<template>
  <section v-if="visible" :class="{ panel: !compact, 'tasks-compact': compact }" aria-labelledby="own-tasks-h">
    <component :is="compact ? 'h3' : 'h2'" id="own-tasks-h" :class="{ 'sr-only': compact }">Your tasks</component>
    <p v-if="!tasks.length" class="note">No open tasks.</p>
    <!-- Narrow column (Today): a list instead of a table. -->
    <ul v-else-if="compact" class="row-list">
      <li v-for="t in sortedTasks" :key="t.id">
        <span class="row-main">
          <strong class="row-title">{{ t.title }}</strong>
          <span class="row-sub">
            {{ t.dueOn ? `Due ${formatCalendarDate(t.dueOn)}` : 'No date' }}<template v-if="t.organizationId"> · <router-link class="name-link" :to="{ name: 'organization', params: { id: t.organizationId } }">{{ t.organizationName }}</router-link></template>
          </span>
        </span>
        <span v-if="canEdit" class="row-end flat-actions">
          <BaseButton type="button" variant="secondary" @click="finish(t)" icon="check" icon-only :title="`Mark done: ${t.title}`">Mark done<span class="sr-only">: {{ t.title }}</span></BaseButton>
        </span>
      </li>
    </ul>
    <div v-else class="data-wrap">
      <table class="data-table">
        <caption class="sr-only">Open tasks</caption>
        <thead>
          <tr><SortTh label="Task" :sorted="sort.ariaSort('task')" @sort="sort.click('task')" /><SortTh label="Contact" :sorted="sort.ariaSort('contact')" @sort="sort.click('contact')" /><SortTh class="shrink" label="Due" :sorted="sort.ariaSort('due')" @sort="sort.click('due')" /><th v-if="canEdit" scope="col" class="shrink"><span class="sr-only">Action</span></th></tr>
        </thead>
        <tbody>
          <tr v-for="t in sortedTasks" :key="t.id">
            <th scope="row" class="wrap">{{ t.title }}</th>
            <td>
              <router-link v-if="t.organizationId" class="name-link" :to="{ name: 'organization', params: { id: t.organizationId } }">{{ t.organizationName }}</router-link>
              <span v-else class="cell-sub">None</span>
            </td>
            <td class="shrink">{{ t.dueOn ? formatCalendarDate(t.dueOn) : 'No date' }}</td>
            <td v-if="canEdit" class="shrink">
              <BaseButton type="button" variant="secondary" @click="finish(t)" icon="check" icon-only :title="`Mark done: ${t.title}`">Mark done<span class="sr-only">: {{ t.title }}</span></BaseButton>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <form v-if="canEdit && !compact" class="task-add" novalidate @submit.prevent="add">
      <div class="task-add-fields">
        <div>
          <label for="task-title">New task</label>
          <BaseInput id="task-title" ref="titleInput" v-model="title" maxlength="300" autocomplete="off" />
        </div>
        <div>
          <label for="task-due">Due (optional)</label>
          <BaseInput id="task-due" v-model="dueOn" type="date" />
        </div>
        <div>
          <label for="task-org">Contact (optional)</label>
          <BaseSelect id="task-org" v-model="organizationId">
            <option value="">No contact</option>
            <option v-for="c in contacts" :key="c.id" :value="c.id">{{ c.name }}</option>
          </BaseSelect>
        </div>
      </div>
      <BaseButton type="submit" :disabled="busy" icon="plus">Add task</BaseButton>
    </form>
    <p v-if="notice" class="ok-note" role="status">{{ notice }}</p>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  </section>
</template>

<style scoped>
.task-add { margin-top: 1rem; display: grid; gap: .75rem; }
.task-add-fields { display: grid; gap: .75rem; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); align-items: end; }
.tasks-compact .task-add-fields { grid-template-columns: 1fr; }
.task-add-fields label { display: block; margin-bottom: .25rem; }
</style>
