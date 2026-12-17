<script setup lang="ts">
import BaseButton from '../../ui/BaseButton.vue';
import BaseInput from '../../ui/BaseInput.vue';
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import { followUp, STAGE_LABEL } from '../../lib/crm';
import { formatCalendarShort, formatDateShort } from '../../lib/format';
import { COMMAND_HELP, findContacts, openContacts, parseCommand, shortcutCommand, type Command } from '../../lib/quickCommands';
import type { CrmContactRow } from '../../contract';
import type * as C from '../../contract';
import type { z } from 'zod';
import '../../preview/preview.css';

// Quick actions: type a short command, read what it will do, press Apply. No AI is involved. Below it, the open leads and
// opportunities sorted by what needs you first.
const rows = ref<CrmContactRow[]>([]);
const loadProblem = ref('');
const input = ref('');
const problem = ref('');
const done = ref('');
const busy = ref(false);
const picked = ref('');

// My quick actions: saved shortcuts (stored in the database). A shortcut only fills the command box above;
// you still read the plan and press Apply.
type Saved = z.infer<typeof C.quickAction>;
const saved = ref<Saved[]>([]);
const shortcutWho = ref('');
const shortcutHint = ref('');
const editing = ref(false);
const form = ref<{ id: string | null; label: string; kind: Saved['kind']; body: string; dueInDays: string }>({ id: null, label: '', kind: 'task', body: '', dueInDays: '' });
const formProblem = ref('');
const KIND_LABEL: Record<Saved['kind'], string> = { note: 'Add a note', task: 'Add a task', followup: 'Set a follow-up' };

async function loadSaved() {
  try { saved.value = (await adminApi.quickActions()).actions; } catch { /* the command box still works without shortcuts */ }
}
function useShortcut(a: Saved) {
  shortcutHint.value = '';
  if (a.kind !== 'task' && !shortcutWho.value.trim()) { shortcutHint.value = 'Type a contact name in "For which contact?" first.'; return; }
  input.value = shortcutCommand(a, shortcutWho.value);
  onInput();
}
function startEdit(a?: Saved) {
  formProblem.value = '';
  form.value = a ? { id: a.id, label: a.label, kind: a.kind, body: a.body, dueInDays: a.dueInDays === null ? '' : String(a.dueInDays) } : { id: null, label: '', kind: 'task', body: '', dueInDays: '' };
  editing.value = true;
}
async function saveShortcut() {
  formProblem.value = '';
  const days = form.value.dueInDays.trim();
  if (form.value.kind !== 'note' && days && !/^\d{1,3}$/.test(days)) { formProblem.value = 'Days must be a whole number from 0 to 365.'; return; }
  try {
    await adminApi.quickActionSave({ id: form.value.id, label: form.value.label, kind: form.value.kind, body: form.value.body, dueInDays: form.value.kind === 'note' || !days ? null : Number(days) });
    editing.value = false;
    await loadSaved();
  } catch (e) { formProblem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please check the fields and try again.'; }
}
async function removeShortcut(a: Saved) {
  try { await adminApi.quickActionDelete(a.id); await loadSaved(); } catch { formProblem.value = 'That did not delete. Please try again.'; }
}

async function load() {
  try { rows.value = await adminApi.crmContacts(); } catch { loadProblem.value = 'We could not load your contacts. Please reload.'; }
}
onMounted(() => { void load(); void loadSaved(); });

const parsed = computed(() => (input.value.trim() ? parseCommand(input.value) : null));
const command = computed<Command | null>(() => (parsed.value?.ok ? parsed.value.command : null));
const whoText = computed(() => (command.value && command.value.kind !== 'task' ? command.value.who : command.value?.kind === 'task' ? command.value.who : null));
const matches = computed(() => (whoText.value ? findContacts(whoText.value, rows.value) : []));
const target = computed(() => {
  if (!whoText.value) return null;
  if (picked.value) return matches.value.find((r) => r.organizationId === picked.value) ?? null;
  return matches.value.length === 1 || (matches.value.length > 1 && matches.value[0]!.name.toLowerCase() === whoText.value.toLowerCase()) ? matches.value[0]! : null;
});
const needsPick = computed(() => !!whoText.value && matches.value.length > 1 && !target.value);
const unknownWho = computed(() => !!whoText.value && matches.value.length === 0);
const plan = computed(() => {
  const c = command.value;
  if (!c) return '';
  const who = target.value?.name ?? '';
  if (c.kind === 'note') return `Add this note to ${who}: "${c.text}"`;
  if (c.kind === 'task') return `Add a task${c.dueOn ? ` due ${formatCalendarShort(c.dueOn)}` : ''}${who ? ` for ${who}` : ''}: "${c.text}"`;
  return `Set ${who}'s follow-up date to ${formatCalendarShort(c.dueOn)}${c.nextStep ? ` and the next step to "${c.nextStep}"` : ''}`;
});
const ready = computed(() => !!command.value && !needsPick.value && !unknownWho.value && (command.value.kind === 'task' ? command.value.who === null || !!target.value : !!target.value));

function onInput() { picked.value = ''; done.value = ''; problem.value = ''; }
async function apply() {
  const c = command.value;
  if (!c || !ready.value) return;
  busy.value = true; problem.value = ''; done.value = '';
  try {
    const org = target.value;
    if (c.kind === 'note' && org) await adminApi.crmAddNote(org.organizationId, c.text);
    else if (c.kind === 'task') await adminApi.crmAddTask({ title: c.text, dueOn: c.dueOn, organizationId: org?.organizationId ?? null });
    else if (c.kind === 'followup' && org) {
      const record = await adminApi.crmRecord(org.organizationId);
      const deal = record.deals.find((d) => !d.wonAt && d.stage !== 'won' && d.stage !== 'lost') ?? null;
      if (!deal) { problem.value = `${org.name} has no open deal, so there is no follow-up date to set.`; busy.value = false; return; }
      await adminApi.crmSetFollowUp(deal.id, c.dueOn, c.nextStep || deal.nextStep || '');
    }
    done.value = 'Done: ' + plan.value;
    input.value = ''; picked.value = '';
    await load();
  } catch (e) { problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please try again.'; }
  busy.value = false;
}

const summary = computed(() => openContacts(rows.value));
const stageText = (r: CrmContactRow) => (r.stage ? STAGE_LABEL[r.stage] : '');
function fill(r: CrmContactRow) { input.value = `followup ${r.name}: `; onInput(); document.getElementById('qa-input')?.focus(); }
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Quick actions</h1>
      <p class="lead-line">Type a short command to add a note or task, or to set a follow-up date. You read what it will do before anything is saved.</p>
    </div>
  </div>
  <p v-if="loadProblem" class="problem" role="alert">{{ loadProblem }}</p>

  <section class="card" aria-labelledby="qa-h">
    <h2 id="qa-h">Command</h2>
    <label for="qa-input">What do you want to do?</label>
    <BaseInput id="qa-input" v-model="input" type="text" autocomplete="off" placeholder="note Pat Lee: wants a call on Friday" @input="onInput" @keydown.enter.prevent="apply" />
    <ul class="hint">
      <li v-for="h in COMMAND_HELP" :key="h"><code>{{ h }}</code></li>
    </ul>
    <p v-if="parsed && !parsed.ok" class="hint">{{ parsed.help }}</p>
    <p v-if="unknownWho" class="problem" role="alert">No contact matches "{{ whoText }}". Check the spelling.</p>
    <fieldset v-if="needsPick">
      <legend>Which one?</legend>
      <label v-for="r in matches.slice(0, 6)" :key="r.organizationId" class="check"><input v-model="picked" type="radio" name="qa-who" :value="r.organizationId" /> {{ r.name }}<span class="hint"> {{ stageText(r) }}</span></label>
    </fieldset>
    <p v-if="ready" class="note">{{ plan }}</p>
    <BaseButton :disabled="!ready || busy" @click="apply">{{ busy ? 'Saving…' : 'Apply' }}</BaseButton>
    <p v-if="done" role="status">{{ done }}</p>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  </section>

  <section class="card" aria-labelledby="my-h">
    <h2 id="my-h">My quick actions</h2>
    <p class="hint">Save the things you type often. Pick a contact, press a shortcut, and it fills the command box above. You still read the plan and press Apply.</p>
    <label for="qa-who">For which contact?</label>
    <BaseInput id="qa-who" v-model="shortcutWho" type="text" autocomplete="off" placeholder="Pat Lee (not needed for a task)" />
    <p v-if="shortcutHint" class="problem" role="alert">{{ shortcutHint }}</p>
    <p v-if="!saved.length && !editing" class="note">You have no saved quick actions yet.</p>
    <ul class="plain-list">
      <li v-for="a in saved" :key="a.id" class="open-row">
        <BaseButton variant="secondary" @click="useShortcut(a)">{{ a.label }}</BaseButton>
        <span class="hint">{{ KIND_LABEL[a.kind] }}<template v-if="a.body">: "{{ a.body }}"</template><template v-if="a.dueInDays !== null"> · {{ a.dueInDays === 0 ? 'today' : `in ${a.dueInDays} day${a.dueInDays === 1 ? '' : 's'}` }}</template></span>
        <BaseButton variant="link" @click="startEdit(a)">Edit<span class="sr-only"> {{ a.label }}</span></BaseButton>
        <BaseButton variant="link" @click="removeShortcut(a)">Remove<span class="sr-only"> {{ a.label }}</span></BaseButton>
      </li>
    </ul>
    <BaseButton v-if="!editing" variant="secondary" @click="startEdit()">Add a quick action</BaseButton>
    <form v-else @submit.prevent="saveShortcut">
      <label for="sq-label">Name</label>
      <BaseInput id="sq-label" v-model="form.label" type="text" maxlength="60" placeholder="Call back this week" />
      <label for="sq-kind">What it does</label>
      <select id="sq-kind" v-model="form.kind"><option v-for="(t, k) in KIND_LABEL" :key="k" :value="k">{{ t }}</option></select>
      <label for="sq-body">{{ form.kind === 'followup' ? 'Next step (optional)' : form.kind === 'note' ? 'Note text' : 'Task text' }}</label>
      <BaseInput id="sq-body" v-model="form.body" type="text" maxlength="500" />
      <template v-if="form.kind !== 'note'">
        <label for="sq-days">Date: days from today (optional for a task)</label>
        <BaseInput id="sq-days" v-model="form.dueInDays" type="text" inputmode="numeric" placeholder="2" />
      </template>
      <p v-if="formProblem" class="problem" role="alert">{{ formProblem }}</p>
      <BaseButton type="submit">Save quick action</BaseButton>
      <BaseButton variant="link" @click="editing = false">Cancel</BaseButton>
    </form>
  </section>

  <section aria-labelledby="open-h">
    <h2 id="open-h">Open contacts ({{ summary.total }})</h2>
    <p class="hint">Open leads and opportunities, with what needs you first. Click a name for the full record, or "Set date" to start a follow-up command.</p>
    <p v-if="!summary.total && !loadProblem" class="note">No open contacts right now.</p>
    <article v-for="g in summary.groups" :key="g.key" class="card">
      <h3>{{ g.title }} ({{ g.rows.length }})</h3>
      <p class="hint">{{ g.hint }}</p>
      <ul class="plain-list">
        <li v-for="r in g.rows" :key="r.organizationId" class="open-row">
          <RouterLink :to="{ name: 'admin-contact', params: { id: r.organizationId } }">{{ r.name }}</RouterLink>
          <span class="hint"> {{ stageText(r) }}<template v-if="r.followUpOn"> · {{ followUp(r.followUpOn).tone === 'overdue' ? 'was due ' : 'follow-up ' }}{{ formatCalendarShort(r.followUpOn) }}</template><template v-if="r.lastActivityAt"> · last activity {{ formatDateShort(r.lastActivityAt) }}</template></span>
          <BaseButton variant="link" @click="fill(r)">Set date</BaseButton>
        </li>
      </ul>
    </article>
  </section>
</template>

<style scoped>
.plain-list { list-style: none; margin: 0; padding: 0; }
.open-row { display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; padding: 4px 0; }
.check { display: flex; gap: 8px; align-items: center; margin: 6px 0; }
</style>
