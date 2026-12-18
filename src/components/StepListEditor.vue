<script setup lang="ts">
import BaseInput from '../ui/BaseInput.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseTextarea from '../ui/BaseTextarea.vue';
import BaseButton from '../ui/BaseButton.vue';
import DragHandle from './DragHandle.vue';
import { useDragReorder } from '../lib/dragReorder';
// Edits a list of onboarding steps: used by the Add client wizard (this
// client's copy) and by the default step list. Plain form controls, every
// field labelled, move up/down with buttons (no drag and drop needed).
import { reactive } from 'vue';
import { FOR_WHOM_LABEL, STEP_TYPE_LABEL, type ForWhom, type StepItem, type StepType } from '../lib/adminApi';

const props = defineProps<{ modelValue: StepItem[]; idPrefix: string; showLinks?: boolean; template?: boolean; dueDays?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [StepItem[]] }>();

const types = Object.keys(STEP_TYPE_LABEL) as StepType[];
const whom = Object.keys(FOR_WHOM_LABEL) as ForWhom[];
/** The reminder switch: Off, or days before the due date. A step with no value yet uses the portal default of 2. */
const REMINDER_CHOICES = [1, 2, 3, 5, 7, 14];
const reminderValue = (s: StepItem) => (s.reminderDaysBefore === undefined ? '2' : s.reminderDaysBefore === null ? 'off' : String(s.reminderDaysBefore));
const choices = (s: StepItem) => (s.reminderDaysBefore && !REMINDER_CHOICES.includes(s.reminderDaysBefore) ? [...REMINDER_CHOICES, s.reminderDaysBefore].sort((a, b) => a - b) : REMINDER_CHOICES);

function update(next: StepItem[]) {
  emit('update:modelValue', next);
}
function set(i: number, patch: Partial<StepItem>) {
  update(props.modelValue.map((s, j) => (j === i ? { ...s, ...patch } : s)));
}
/** Move the step at index `from` to index `to` (drag and drop, or one place with the arrow keys on its grip). */
function moveTo(from: number, to: number) {
  if (to < 0 || to >= props.modelValue.length || to === from) return;
  const next = [...props.modelValue];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  update(next);
  shifted(from, to);
}
const reorder = useDragReorder({ ids: () => props.modelValue.map((_, i) => String(i)), onMove: (id, to) => moveTo(Number(id), to) });
function remove(i: number) {
  update(props.modelValue.filter((_, j) => j !== i));
  shifted(i, null);
}
/** Each step shows as one title row; Edit opens its fields. A step with no title stays open so it gets filled in. */
const open = reactive(new Set<number>());
const isOpen = (i: number) => open.has(i) || !props.modelValue[i]?.title.trim();
function toggle(i: number) {
  if (open.has(i)) open.delete(i);
  else open.add(i);
}
/** Keep the open rows on the right steps after a move (to = new index) or a remove (to = null). */
function shifted(from: number, to: number | null) {
  const was = [...open];
  open.clear();
  for (const n of was) {
    if (to === null) {
      if (n < from) open.add(n);
      else if (n > from) open.add(n - 1);
    } else if (n === from) open.add(to);
    else if (from < to && n > from && n <= to) open.add(n - 1);
    else if (from > to && n >= to && n < from) open.add(n + 1);
    else open.add(n);
  }
}
/** Close every step again; the pages call this after a save. */
function collapseAll() {
  open.clear();
}
defineExpose({ collapseAll });
function add() {
  open.add(props.modelValue.length);
  update([
    ...props.modelValue,
    { type: 'info', forWhom: 'client_team', title: '', body: '', link: null, linkSlot: null, reminderDaysBefore: 2 },
  ]);
}
</script>

<template>
  <p class="hint">Reminder emails go out before a step's due date, and only when the step has one. Choose Off on a step that needs none.</p>
  <ol class="step-list">
    <li v-for="(step, i) in modelValue" :key="i" class="step-item" :class="reorder.rowClass(i, String(i))"
      @dragover="reorder.over($event, i)" @drop.prevent="reorder.drop(i)">
      <div class="step-row">
        <DragHandle :label="`step ${i + 1}`" @dragstart="reorder.start($event, String(i))" @dragend="reorder.end()" @up="moveTo(i, i - 1)" @down="moveTo(i, i + 1)" />
        <span class="step-row-title"><strong>Step {{ i + 1 }}<span v-if="step.title">: {{ step.title }}</span></strong>
          <span class="hint">{{ STEP_TYPE_LABEL[step.type] }}, {{ FOR_WHOM_LABEL[step.forWhom] }}</span></span>
        <span class="icon-actions">
          <BaseButton type="button" variant="secondary" icon-only :icon="isOpen(i) ? 'close' : 'pencil'" :aria-expanded="isOpen(i)" :aria-controls="`${idPrefix}-body-${i}`" @click="toggle(i)">{{ isOpen(i) ? 'Close' : 'Edit' }} step {{ i + 1 }}</BaseButton>
          <BaseButton type="button" variant="danger" icon-only icon="trash" :disabled="modelValue.length === 1" @click="remove(i)" title="Remove">Remove step {{ i + 1 }}</BaseButton>
        </span>
      </div>
      <fieldset v-show="isOpen(i)" :id="`${idPrefix}-body-${i}`">
        <legend class="sr-only">Step {{ i + 1 }}<span v-if="step.title">: {{ step.title }}</span></legend>
        <label :for="`${idPrefix}-title-${i}`">Title</label>
        <BaseInput :id="`${idPrefix}-title-${i}`" :value="step.title" maxlength="200" required
          @input="set(i, { title: ($event.target as HTMLInputElement).value })" />

        <div class="two-col">
          <div>
            <label :for="`${idPrefix}-type-${i}`">Kind of step</label>
            <BaseSelect :id="`${idPrefix}-type-${i}`" :value="step.type"
              @change="set(i, { type: ($event.target as HTMLSelectElement).value as StepType })">
              <option v-for="t in types" :key="t" :value="t">{{ STEP_TYPE_LABEL[t] }}</option>
            </BaseSelect>
          </div>
          <div>
            <label :for="`${idPrefix}-whom-${i}`">Who it is for</label>
            <BaseSelect :id="`${idPrefix}-whom-${i}`" :value="step.forWhom"
              @change="set(i, { forWhom: ($event.target as HTMLSelectElement).value as ForWhom })">
              <option v-for="w in whom" :key="w" :value="w">{{ FOR_WHOM_LABEL[w] }}</option>
            </BaseSelect>
          </div>
        </div>

        <label :for="`${idPrefix}-body-${i}`">What the client reads</label>
        <BaseTextarea :id="`${idPrefix}-body-${i}`" :value="step.body" maxlength="4000" rows="3"
          @input="set(i, { body: ($event.target as HTMLTextAreaElement).value })" />

        <template v-if="showLinks && step.type === 'external_link'">
          <label :for="`${idPrefix}-link-${i}`">Link (https://)</label>
          <BaseInput :id="`${idPrefix}-link-${i}`" type="url" inputmode="url" :value="step.link ?? ''"
            :aria-describedby="step.linkSlot ? `${idPrefix}-slot-${i}` : undefined"
            @input="set(i, { link: ($event.target as HTMLInputElement).value || null })" />
          <p v-if="step.linkSlot" :id="`${idPrefix}-slot-${i}`" class="hint">
            Left empty, this step uses the link you entered in the links step.
          </p>
        </template>

        <label :for="`${idPrefix}-reminder-${i}`">Reminder email before the due date</label>
        <BaseSelect :id="`${idPrefix}-reminder-${i}`" :value="reminderValue(step)"
          @change="set(i, { reminderDaysBefore: ($event.target as HTMLSelectElement).value === 'off' ? null : Number(($event.target as HTMLSelectElement).value) })">
          <option value="off">Off</option>
          <option v-for="d in choices(step)" :key="d" :value="String(d)">{{ d }} {{ d === 1 ? 'day' : 'days' }} before</option>
        </BaseSelect>

        <template v-if="dueDays">
          <label :for="`${idPrefix}-due-${i}`">Due, days after kickoff (0 is kickoff day)</label>
          <BaseInput :id="`${idPrefix}-due-${i}`" type="number" min="0" max="730" inputmode="numeric" :value="step.dueDayOffset ?? ''"
            @input="set(i, { dueDayOffset: ($event.target as HTMLInputElement).value === '' ? null : Math.max(0, Math.min(730, Math.round(Number(($event.target as HTMLInputElement).value)))) })" />
        </template>

        <template v-if="template">
          <label class="check-row" :for="`${idPrefix}-off-${i}`">
            <input :id="`${idPrefix}-off-${i}`" type="checkbox" :checked="!!step.startsOff"
              @change="set(i, { startsOff: ($event.target as HTMLInputElement).checked })" />
            Off by default: leave this step out unless I tick it for a client
          </label>
        </template>

      </fieldset>
    </li>
  </ol>
  <BaseButton type="button" variant="secondary" @click="add" icon="plus">Add step</BaseButton>
</template>

<style scoped>
.step-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: .5rem 1rem; align-items: center; text-align: left; }
.step-row-title { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; text-align: left; overflow-wrap: anywhere; }
.step-row-title .hint { margin: 0; }
.check-row { display: flex; align-items: center; gap: .5rem; min-height: 44px; margin-top: .5rem; font-weight: 400; }
.check-row input { flex: none; width: 1.25rem; height: 1.25rem; }
</style>
