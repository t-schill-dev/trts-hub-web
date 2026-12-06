<script setup lang="ts">
// One button for the whole hub, built on Reka UI's Primitive. `variant` replaces the loose class names
// (secondary, danger, caution, link). Everything else (type, disabled, click, aria-*, extra classes) passes
// straight through to the <button>, so it behaves exactly like a plain button. As before, a button with no
// type inside a form submits it.
import { ref } from 'vue';
import { Primitive } from 'reka-ui';

withDefaults(defineProps<{ variant?: 'primary' | 'secondary' | 'danger' | 'caution' | 'link' }>(), { variant: 'primary' });

// A parent that holds a ref to this component can still call focus() (for example to return focus after a form closes).
const el = ref<{ $el: HTMLElement } | null>(null);
defineExpose({ focus: () => el.value?.$el.focus() });
</script>

<template>
  <Primitive ref="el" as="button" :class="variant === 'primary' ? undefined : variant">
    <slot />
  </Primitive>
</template>
