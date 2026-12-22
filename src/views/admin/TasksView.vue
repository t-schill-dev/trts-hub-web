<script setup lang="ts">
// Tasks: every open task in one place, with four counts on top (open, due today, overdue, finished in the last 7 days).
// The owner adds and finishes tasks here; the assistant reads. A task made from a client message links back to it.
import BaseInput from '../../ui/BaseInput.vue';
import BaseSelect from '../../ui/BaseSelect.vue';
import BaseButton from '../../ui/BaseButton.vue';
import PortalIcon from '../../components/PortalIcon.vue';
import QuickCommand from '../../components/QuickCommand.vue';
import FilterMenu from '../../components/FilterMenu.vue';
import SortTh from '../../components/SortTh.vue';
import { compareValues, useColumnSort } from '../../lib/useColumnSort';
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { CrmTaskDetail } from '../../contract';
import { formatCalendarDate } from '../../lib/format';
import { dueTone, sortByUrgency, taskStats } from '../../lib/taskStats';
import { site } from '../../config/site';
import { useSession } from '../../stores/session';
import '../../preview/preview.css';

const session = useSession();
const tasks = ref<CrmTaskDetail[]>([]);
const links = ref<Record<string, string>>({});
const contacts = ref<{ id: string; name: string }[]>([]);
const loading = ref(true);
const problem = ref('');
const notice = ref('');

const dayOf = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: site.timeZone }).format(new Date(iso));
const today = dayOf(new Date().toISOString());

async function load() {
  try {
    tasks.value = (await adminApi.crmTasks()).tasks;
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load the tasks. Please reload.';
  } finally {
    loading.value = false;
  }
}
onMounted(async () => {
  await load();
  try {
    links.value = Object.fromEntries((await adminApi.inboxTaskLinks()).links.map((l) => [l.taskId, l.projectId]));
  } catch {
    links.value = {};
  }
  try {
    contacts.value = (await adminApi.crmContacts()).filter((c) => c.active).map((c) => ({ id: c.organizationId, name: c.name })).sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    contacts.value = [];
  }
});

const stats = computed(() => taskStats(tasks.value, today, dayOf));
type Filter = 'open' | 'overdue' | 'today' | 'upcoming' | 'none' | 'done';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'open', label: 'All open' }, { key: 'overdue', label: 'Overdue' }, { key: 'today', label: 'Due today' },
  { key: 'upcoming', label: 'Later' }, { key: 'none', label: 'No date' }, { key: 'done', label: 'Finished' },
];
const filter = ref<Filter>('open');
const query = ref('');
const sort = useColumnSort<'task' | 'contact' | 'due'>();
const shown = computed(() => {
  const q = query.value.trim().toLowerCase();
  let list = filter.value === 'done'
    ? tasks.value.filter((t) => t.done)
    : sortByUrgency(tasks.value.filter((t) => !t.done), today).filter((t) => filter.value === 'open' || dueTone(t.dueOn, today) === filter.value);
  if (q) list = list.filter((t) => `${t.title} ${t.organizationName ?? ''}`.toLowerCase().includes(q));
  const k = sort.key.value;
  if (!k) return list;
  const val = (t: CrmTaskDetail) => (k === 'task' ? t.title : k === 'contact' ? t.organizationName : t.dueOn);
  return list.map((t, i) => ({ t, i })).sort((a, b) => compareValues(val(a.t), val(b.t), sort.dir.value) || a.i - b.i).map((x) => x.t);
});
const TONE_TEXT = { overdue: 'Overdue', today: 'Today', upcoming: '', none: '' } as const;

async function finish(t: CrmTaskDetail) {
  problem.value = ''; notice.value = '';
  try {
    await adminApi.crmSetTaskDone(t.id, true);
    notice.value = `Done: ${t.title}`;
    await load();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please try again.';
  }
}

// Edit one task in place: its words, its date and its contact.
const editId = ref<string | null>(null);
const edit = ref({ title: '', dueOn: '', organizationId: '' });
const editMissing = ref('');
function startEdit(t: CrmTaskDetail) {
  editId.value = t.id;
  edit.value = { title: t.title, dueOn: t.dueOn ?? '', organizationId: t.organizationId ?? '' };
  editMissing.value = '';
}
async function saveEdit() {
  editMissing.value = ''; problem.value = ''; notice.value = '';
  if (!edit.value.title.trim()) { editMissing.value = 'Type what the task is.'; return; }
  busy.value = true;
  try {
    await adminApi.crmUpdateTask(editId.value!, { title: edit.value.title.trim(), dueOn: edit.value.dueOn || null, organizationId: edit.value.organizationId || null });
    notice.value = `Saved: ${edit.value.title.trim()}`;
    editId.value = null;
    await load();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please try again.';
  } finally {
    busy.value = false;
  }
}

const adding = ref(false);
const title = ref('');
const dueOn = ref('');
const organizationId = ref('');
const busy = ref(false);
const missing = ref('');
async function add() {
  missing.value = ''; problem.value = ''; notice.value = '';
  if (!title.value.trim()) { missing.value = 'Type what the task is.'; return; }
  busy.value = true;
  try {
    await adminApi.crmAddTask({ title: title.value.trim(), dueOn: dueOn.value || null, organizationId: organizationId.value || null });
    notice.value = `Added: ${title.value.trim()}`;
    title.value = ''; dueOn.value = ''; organizationId.value = ''; adding.value = false;
    await load();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please try again.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Tasks</h1>
      <p class="lead-line" role="status">{{ loading ? 'Loading…' : `${stats.open} open. ${stats.overdue ? `${stats.overdue} overdue.` : 'Nothing overdue.'}` }}</p>
    </div>
    <BaseButton v-if="session.isOwner" type="button" icon="plus" @click="adding = !adding">{{ adding ? 'Close' : 'Add task' }}</BaseButton>
  </div>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  <p v-if="notice" class="ok" role="status">{{ notice }}</p>

  <form v-if="adding && session.isOwner" class="panel task-form" novalidate @submit.prevent="add">
    <div class="task-fields">
      <div><label for="t-title">New task</label><BaseInput id="t-title" v-model="title" maxlength="300" autocomplete="off" /></div>
      <div><label for="t-due">Due (optional)</label><BaseInput id="t-due" v-model="dueOn" type="date" /></div>
      <div>
        <label for="t-org">Contact (optional)</label>
        <BaseSelect id="t-org" v-model="organizationId">
          <option value="">No contact</option>
          <option v-for="c in contacts" :key="c.id" :value="c.id">{{ c.name }}</option>
        </BaseSelect>
      </div>
    </div>
    <p v-if="missing" class="problem" role="alert">{{ missing }}</p>
    <BaseButton type="submit" :disabled="busy" icon="plus">Add task</BaseButton>
  </form>

  <ul class="tiles" aria-label="Task counts">
    <li v-for="t in [
      { key: 'open', label: 'Open', n: stats.open, note: 'Still to do' },
      { key: 'today', label: 'Due today', n: stats.dueToday, note: 'Today' },
      { key: 'overdue', label: 'Overdue', n: stats.overdue, note: 'Past their date' },
      { key: 'done', label: 'Finished', n: stats.doneWeek, note: 'In the last 7 days' },
    ]" :key="t.key">
      <button type="button" class="tile" :class="{ on: filter === (t.key as Filter) }" :aria-pressed="filter === t.key" @click="filter = t.key as Filter">
        <span class="tile-label">{{ t.label }}</span>
        <span class="tile-n">{{ t.n }}</span>
        <span class="tile-note">{{ t.note }}</span>
      </button>
    </li>
  </ul>

  <section class="panel" aria-labelledby="list-h">
    <div class="list-head">
      <h2 id="list-h">Tasks <span class="count">{{ shown.length }}</span></h2>
    </div>
    <FilterMenu :active="filter === 'open' ? 0 : 1">
      <template #lead>
        <label class="sr-only" for="t-search">Search tasks</label>
        <BaseInput id="t-search" v-model="query" type="search" placeholder="Search tasks" />
      </template>
      <div class="fm-group">
        <label class="fm-label" for="t-filter">Show</label>
        <BaseSelect id="t-filter" v-model="filter">
          <option v-for="f in FILTERS" :key="f.key" :value="f.key">{{ f.label }}</option>
        </BaseSelect>
      </div>
    </FilterMenu>
    <p v-if="!shown.length" class="note">{{ filter === 'done' ? 'Nothing finished in the last 7 days.' : 'No tasks here.' }}</p>
    <div v-else class="data-wrap">
      <table class="data-table">
        <caption class="sr-only">Tasks</caption>
        <thead>
          <tr>
            <SortTh label="Task" :sorted="sort.ariaSort('task')" @sort="sort.click('task')" />
            <SortTh label="Contact" :sorted="sort.ariaSort('contact')" @sort="sort.click('contact')" />
            <SortTh class="shrink" label="Due" :sorted="sort.ariaSort('due')" @sort="sort.click('due')" />
            <th scope="col" class="shrink"><span class="sr-only">Action</span></th>
          </tr>
        </thead>
        <tbody>
          <template v-for="t in shown" :key="t.id">
          <tr v-if="editId === t.id" class="editing">
            <td colspan="4">
              <form class="task-fields" novalidate @submit.prevent="saveEdit">
                <div><label :for="`e-title-${t.id}`">Task</label><BaseInput :id="`e-title-${t.id}`" v-model="edit.title" maxlength="300" autocomplete="off" /></div>
                <div><label :for="`e-due-${t.id}`">Due</label><BaseInput :id="`e-due-${t.id}`" v-model="edit.dueOn" type="date" /></div>
                <div>
                  <label :for="`e-org-${t.id}`">Contact</label>
                  <BaseSelect :id="`e-org-${t.id}`" v-model="edit.organizationId">
                    <option value="">No contact</option>
                    <option v-if="t.organizationId && !contacts.some((c) => c.id === t.organizationId)" :value="t.organizationId">{{ t.organizationName }}</option>
                    <option v-for="c in contacts" :key="c.id" :value="c.id">{{ c.name }}</option>
                  </BaseSelect>
                </div>
                <div class="edit-actions">
                  <BaseButton type="submit" :disabled="busy" icon="check">Save task</BaseButton>
                  <BaseButton type="button" variant="secondary" icon="close" @click="editId = null">Cancel</BaseButton>
                </div>
                <p v-if="editMissing" class="problem edit-problem" role="alert">{{ editMissing }}</p>
              </form>
            </td>
          </tr>
          <tr v-else>
            <th scope="row" class="wrap">
              {{ t.title }}
              <router-link v-if="links[t.id]" class="quiet-link msg-link" :to="{ name: 'admin-inbox', query: { thread: links[t.id] } }"><PortalIcon name="mail" />Open message<span class="sr-only">: {{ t.title }}</span></router-link>
            </th>
            <td>
              <router-link v-if="t.organizationId" class="name-link" :to="{ name: 'admin-contact', params: { id: t.organizationId } }">{{ t.organizationName }}</router-link>
              <span v-else class="cell-sub">None</span>
            </td>
            <td class="shrink">
              <span v-if="t.done" class="tag tag-done">Done</span>
              <template v-else>
                {{ t.dueOn ? formatCalendarDate(t.dueOn) : 'No date' }}
                <span v-if="TONE_TEXT[dueTone(t.dueOn, today)]" class="tag" :class="`tag-${dueTone(t.dueOn, today)}`">{{ TONE_TEXT[dueTone(t.dueOn, today)] }}</span>
              </template>
            </td>
            <td class="shrink actions">
              <BaseButton v-if="session.isOwner" type="button" variant="secondary" @click="startEdit(t)" icon="pencil" icon-only :title="`Edit: ${t.title}`">Edit<span class="sr-only">: {{ t.title }}</span></BaseButton>
              <BaseButton v-if="session.isOwner && !t.done" type="button" variant="secondary" @click="finish(t)" icon="check" icon-only :title="`Mark done: ${t.title}`">Mark done<span class="sr-only">: {{ t.title }}</span></BaseButton>
            </td>
          </tr>
          </template>
        </tbody>
      </table>
    </div>
  </section>

  <details v-if="session.isOwner" class="panel quick">
    <summary>Quick add with a command</summary>
    <p class="hint">Type a short command to add a note or a task, or to set a follow-up date, and save the ones you use often. You read what it will do before anything is saved.</p>
    <QuickCommand @applied="load" />
  </details>
</template>

<style scoped>
.task-form { display: grid; gap: .75rem; margin-bottom: 1rem; }
.task-fields { display: grid; gap: .75rem; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); align-items: end; }
.task-fields label { display: block; margin-bottom: .25rem; }
.tiles { list-style: none; margin: 0 0 1.25rem; padding: 0; display: grid; gap: .875rem; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); }
.tiles > li { padding: 0; border: 0; }
.tile { all: unset; box-sizing: border-box; cursor: pointer; width: 100%; display: grid; gap: .125rem; padding: .875rem 1rem; background: var(--white); border: 1px solid var(--line); border-radius: var(--radius-panel); color: var(--navy); }
button.tile:hover:not(:disabled) { background: var(--white); color: var(--navy); transform: translateY(-2px); }
.tile:focus-visible { outline: 3px solid var(--navy); outline-offset: 2px; }
.tile.on { border-color: var(--navy); box-shadow: 0 0 0 1px var(--navy); }
.tile-label { font-weight: 700; color: var(--muted); font-size: var(--text-ui); }
.tile-n { font-family: var(--font-serif); font-weight: 600; font-size: var(--text-headline); line-height: 1.1; }
.tile-note { color: var(--muted); font-size: var(--text-caption); }
.list-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .75rem 1rem; margin-bottom: .5rem; }
.list-head h2 { margin: 0; }
.count { font-size: var(--text-caption); font-weight: 700; color: var(--muted); background: var(--ground); border: 1px solid var(--line); border-radius: 999px; padding: 0 .6rem; }
.list-tools { display: flex; flex-wrap: wrap; gap: .5rem 1rem; align-items: center; }
.actions { white-space: nowrap; }
.actions > * + * { margin-left: .5rem; }
.edit-actions { display: flex; gap: .5rem; align-items: center; }
.edit-problem { grid-column: 1 / -1; margin: 0; }
.quick { margin-top: 1rem; }
.quick > summary { cursor: pointer; font-weight: 700; color: var(--navy); }
.msg-link { display: inline-flex; margin-left: .5rem; font-weight: 400; }
@media (prefers-reduced-motion: reduce) { button.tile:hover:not(:disabled) { transform: none; } }
</style>
