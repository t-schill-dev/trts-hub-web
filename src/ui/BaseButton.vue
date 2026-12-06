<script setup lang="ts">
// One button for the whole hub. Variants replace the loose class names (secondary, danger, caution, link).
// It renders a plain <button> so the global rules in style.css keep working during the move.
withDefaults(defineProps<{
  variant?: 'primary' | 'secondary' | 'danger' | 'caution' | 'link';
  size?: 'normal' | 'compact';
  type?: 'button' | 'submit' | 'reset';
}>(), { variant: 'primary', size: 'normal', type: 'button' });
</script>

<template>
  <button
    :type="type"
    :class="[variant === 'primary' ? '' : variant, size === 'compact' ? 'compact' : '']"
  >
    <slot />
  </button>
</template>
