<script setup lang="ts">
import BaseSelect from '../ui/BaseSelect.vue';
// "What should the client do?" and, for a client action, "What kind of action?". Below it, one line that says what the
// client will see and what closes the step, so both sides know what the step means. It only reports a change; the
// form around it owns the step.
import { computed } from 'vue';
import type { LinkSlot, StepType } from '../contract';
import { ACTIONS, KINDS, actionOf, kindOf, patchForKind, previewLine, type ActionKind, type StepKind } from '../lib/stepKinds';

const props = defineProps<{ step: { type: StepType; linkSlot?: LinkSlot | null; title: string; link?: string | null }; idPrefix: string }>();
const emit = defineEmits<{ patch: [{ type?: StepType; linkSlot?: LinkSlot | null; link?: null }] }>();

const kind = computed(() => kindOf(props.step));
const action = computed(() => actionOf(props.step));
const hint = computed(() => KINDS.find((k) => k.key === kind.value)!.hint);
const setKind = (e: Event) => emit('patch', patchForKind((e.target as HTMLSelectElement).value as StepKind, props.step));
const setAction = (e: Event) => emit('patch', { linkSlot: ACTIONS.find((a) => a.key === ((e.target as HTMLSelectElement).value as ActionKind))!.slot });
</script>

<template>
  <div class="kind-picker">
    <label :for="`${idPrefix}-kind`">What should the client do?</label>
    <BaseSelect :id="`${idPrefix}-kind`" :value="kind" :aria-describedby="`${idPrefix}-kind-hint`" @change="setKind">
      <option v-for="k in KINDS" :key="k.key" :value="k.key">{{ k.label }}</option>
    </BaseSelect>
    <p :id="`${idPrefix}-kind-hint`" class="hint">{{ hint }}</p>
    <template v-if="kind === 'client_action'">
      <label :for="`${idPrefix}-action`">What kind of action?</label>
      <BaseSelect :id="`${idPrefix}-action`" :value="action" @change="setAction">
        <option v-for="a in ACTIONS" :key="a.key" :value="a.key">{{ a.label }}</option>
      </BaseSelect>
    </template>
    <p class="kind-preview"><strong>What happens:</strong> {{ previewLine(step) }}</p>
  </div>
</template>

<style scoped>
.kind-preview { margin: .5rem 0 0; padding: .5rem .75rem; background: var(--sand, #f4efe6); border-radius: var(--radius-panel); }
</style>
