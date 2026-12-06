<script setup lang="ts">
// One drop-down for the whole hub. A real <select> (best on phones and with screen readers); put <option>s in the
// slot. v-model works as on a plain select, with any value type (strings, numbers, null).
import { ref } from 'vue';

const model = defineModel<unknown>();
const el = ref<HTMLSelectElement | null>(null);
defineExpose({ focus: () => el.value?.focus(), el });
</script>

<template>
  <select ref="el" v-model="model">
    <slot />
  </select>
</template>
