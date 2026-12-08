<script setup lang="ts">
// An unstyled button for on/off and pick-one controls whose look comes from the parent's class (filter boxes,
// clickable funnel stages, source rows). It never submits a form. Pass aria-pressed and @click as on a plain button.
</script>

<template>
  <button type="button"><slot /></button>
</template>
