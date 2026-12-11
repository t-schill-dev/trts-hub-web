<script setup lang="ts">
// Steps that the default list marks "off by default" (such as the optional intake form). They are not in the
// client's steps until the owner ticks them here. The Tally link for a ticked step is typed into the step's
// own link box in the list below.
import { computed } from 'vue';
import type { StepItem } from '../lib/adminApi';

const props = defineProps<{ optional: StepItem[]; modelValue: StepItem[]; idPrefix: string }>();
const emit = defineEmits<{ 'update:modelValue': [StepItem[]] }>();

const isOn = (o: StepItem) => props.modelValue.some((s) => s.title === o.title && s.type === o.type);
const left = computed(() => props.optional);
function toggle(o: StepItem, on: boolean) {
  if (on && !isOn(o)) emit('update:modelValue', [...props.modelValue, { ...o }]);
  if (!on) emit('update:modelValue', props.modelValue.filter((s) => !(s.title === o.title && s.type === o.type)));
}
</script>

<template>
  <fieldset v-if="left.length" class="optional-steps">
    <legend>Optional steps, off unless you tick them</legend>
    <label v-for="(o, i) in left" :key="o.title" class="optional-row" :for="`${idPrefix}-optional-${i}`">
      <input :id="`${idPrefix}-optional-${i}`" type="checkbox" :checked="isOn(o)" @change="toggle(o, ($event.target as HTMLInputElement).checked)" />
      <span>Add “{{ o.title }}”<span v-if="o.type === 'external_link'" class="hint"> It opens a link, such as your Tally form. Paste the link into the step below.</span></span>
    </label>
  </fieldset>
</template>

<style scoped>
.optional-steps { margin: 0 0 1rem; }
.optional-row { display: flex; align-items: flex-start; gap: .6rem; min-height: 44px; padding: .4rem 0; font-weight: 400; }
.optional-row input { flex: none; width: 1.25rem; height: 1.25rem; margin-top: .15rem; }
.optional-row .hint { display: block; }
</style>
