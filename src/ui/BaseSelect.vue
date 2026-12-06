<script setup lang="ts">
// One drop-down for the whole hub. A real <select> (best on phones and with screen readers); put <option>s in the
// slot. Use v-model as on a plain select (any value type), or pass :value and @change for a one-way select.
import { getCurrentInstance, ref } from 'vue';

const model = defineModel<unknown>();
const hasModel = 'modelValue' in (getCurrentInstance()?.vnode.props ?? {});
const el = ref<HTMLSelectElement | null>(null);
defineExpose({ focus: () => el.value?.focus(), el });
</script>

<template>
  <select v-if="hasModel" ref="el" v-model="model">
    <slot />
  </select>
  <select v-else ref="el">
    <slot />
  </select>
</template>
