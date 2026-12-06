<script setup lang="ts">
// One text-style input (text, email, url, date, number, search, password) for the whole hub. A real <input>:
// type, id, maxlength, placeholder, aria-*, listeners and classes all pass straight through. v-model works as
// on a plain input, including .number and type="number".
import { ref, useAttrs } from 'vue';

const [model, modifiers] = defineModel<string | number | undefined>();
const attrs = useAttrs();
const el = ref<HTMLInputElement | null>(null);
// A literal "https://" in a template trips the type checker (the // reads as a comment), so url fields get it here.
const urlHint = ['https:', '', ''].join('/');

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
  <input ref="el" :value="model ?? ''" :placeholder="attrs.placeholder as string | undefined ?? (attrs.type === 'url' ? urlHint : undefined)" @input="onInput" />
</template>
