<script setup lang="ts">
// Edits a list of onboarding steps: used by the Add client wizard (this
// client's copy) and by the default step list. Plain form controls, every
// field labelled, move up/down with buttons (no drag and drop needed).
import { FOR_WHOM_LABEL, STEP_TYPE_LABEL, type ForWhom, type StepItem, type StepType } from '../lib/adminApi';

const props = defineProps<{ modelValue: StepItem[]; idPrefix: string; showLinks?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [StepItem[]] }>();

const types = Object.keys(STEP_TYPE_LABEL) as StepType[];
const whom = Object.keys(FOR_WHOM_LABEL) as ForWhom[];

function update(next: StepItem[]) {
  emit('update:modelValue', next);
}
function set(i: number, patch: Partial<StepItem>) {
  update(props.modelValue.map((s, j) => (j === i ? { ...s, ...patch } : s)));
}
function move(i: number, by: -1 | 1) {
  const next = [...props.modelValue];
  const [item] = next.splice(i, 1);
  next.splice(i + by, 0, item!);
  update(next);
}
function remove(i: number) {
  update(props.modelValue.filter((_, j) => j !== i));
}
function add() {
  update([
    ...props.modelValue,
    { type: 'info', forWhom: 'client_team', title: '', body: '', link: null, linkSlot: null },
  ]);
}
</script>

<template>
  <ol class="step-list">
    <li v-for="(step, i) in modelValue" :key="i" class="step-item">
      <fieldset>
        <legend>Step {{ i + 1 }}<span v-if="step.title">: {{ step.title }}</span></legend>
        <label :for="`${idPrefix}-title-${i}`">Title</label>
        <input :id="`${idPrefix}-title-${i}`" :value="step.title" maxlength="200" required
          @input="set(i, { title: ($event.target as HTMLInputElement).value })" />

        <div class="two-col">
          <div>
            <label :for="`${idPrefix}-type-${i}`">Kind of step</label>
            <select :id="`${idPrefix}-type-${i}`" :value="step.type"
              @change="set(i, { type: ($event.target as HTMLSelectElement).value as StepType })">
              <option v-for="t in types" :key="t" :value="t">{{ STEP_TYPE_LABEL[t] }}</option>
            </select>
          </div>
          <div>
            <label :for="`${idPrefix}-whom-${i}`">Who it is for</label>
            <select :id="`${idPrefix}-whom-${i}`" :value="step.forWhom"
              @change="set(i, { forWhom: ($event.target as HTMLSelectElement).value as ForWhom })">
              <option v-for="w in whom" :key="w" :value="w">{{ FOR_WHOM_LABEL[w] }}</option>
            </select>
          </div>
        </div>

        <label :for="`${idPrefix}-body-${i}`">What the client reads</label>
        <textarea :id="`${idPrefix}-body-${i}`" :value="step.body" maxlength="4000" rows="3"
          @input="set(i, { body: ($event.target as HTMLTextAreaElement).value })" />

        <template v-if="showLinks && step.type === 'external_link'">
          <label :for="`${idPrefix}-link-${i}`">Link (https://)</label>
          <input :id="`${idPrefix}-link-${i}`" type="url" inputmode="url" :value="step.link ?? ''"
            :aria-describedby="step.linkSlot ? `${idPrefix}-slot-${i}` : undefined"
            @input="set(i, { link: ($event.target as HTMLInputElement).value || null })" />
          <p v-if="step.linkSlot" :id="`${idPrefix}-slot-${i}`" class="hint">
            Left empty, this step uses the link you entered in the links step.
          </p>
        </template>

        <div class="row-actions">
          <button type="button" class="secondary" :disabled="i === 0" @click="move(i, -1)">
            Move up<span class="sr-only"> step {{ i + 1 }}</span>
          </button>
          <button type="button" class="secondary" :disabled="i === modelValue.length - 1" @click="move(i, 1)">
            Move down<span class="sr-only"> step {{ i + 1 }}</span>
          </button>
          <button type="button" class="secondary" :disabled="modelValue.length === 1" @click="remove(i)">
            Remove<span class="sr-only"> step {{ i + 1 }}</span>
          </button>
        </div>
      </fieldset>
    </li>
  </ol>
  <button type="button" class="secondary" @click="add">Add a step</button>
</template>
