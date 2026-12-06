<script setup lang="ts">
// One multi-line field for the whole hub. A real <textarea>; v-model and every attribute pass through.
import { ref } from 'vue';

const model = defineModel<string | undefined>();
const el = ref<HTMLTextAreaElement | null>(null);
defineExpose({ focus: () => el.value?.focus(), select: () => el.value?.select(), el });
</script>

<template>
  <textarea ref="el" :value="model ?? ''" @input="model = ($event.target as HTMLTextAreaElement).value"></textarea>
</template>
