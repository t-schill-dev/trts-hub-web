<script setup lang="ts">
// One text-style input (text, email, url, date, number, search, password) for the whole hub. A real <input>:
// type, id, maxlength, placeholder, aria-*, listeners and classes all pass straight through. v-model works as
// on a plain input, including .number and type="number".
import { ref, useAttrs } from 'vue';

const [model, modifiers] = defineModel<string | number | undefined>();
const attrs = useAttrs();
const el = ref<HTMLInputElement | null>(null);

function onInput(e: Event) {
  const raw = (e.target as HTMLInputElement).value;
  if (modifiers.number || attrs.type === 'number') {
    const n = parseFloat(raw);
    model.value = Number.isNaN(n) ? raw : n;
  } else {
    model.value = modifiers.trim ? raw.trim() : raw;
  }
}
defineExpose({ focus: () => el.value?.focus(), select: () => el.value?.select(), el });
</script>

<template>
  <input ref="el" :value="model ?? ''" @input="onInput" />
</template>
