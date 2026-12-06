<script setup lang="ts">
// One button for the whole hub, built on Reka UI's Primitive. `variant` replaces the loose class names
// (secondary, danger, caution, link). Everything else (type, disabled, click, aria-*, extra classes) passes
// straight through to the <button>, so it behaves exactly like a plain button. As before, a button with no
// type inside a form submits it.
import { Primitive } from 'reka-ui';

withDefaults(defineProps<{ variant?: 'primary' | 'secondary' | 'danger' | 'caution' | 'link' }>(), { variant: 'primary' });
</script>

<template>
  <Primitive as="button" :class="variant === 'primary' ? undefined : variant">
    <slot />
  </Primitive>
</template>
