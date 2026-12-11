<script setup lang="ts">
// One progress bar for the whole hub. Value is 0 to 1. Reka UI supplies the role, aria values and label;
// the look comes from tokens.css via ui.css.
import { computed } from 'vue';
import { ProgressIndicator, ProgressRoot } from 'reka-ui';

const props = defineProps<{ value: number; label: string }>();
const percent = computed(() => Math.round(Math.min(1, Math.max(0, props.value)) * 100));
</script>

<template>
  <ProgressRoot class="ui-progress" :model-value="percent" :max="100" :aria-label="label">
    <ProgressIndicator class="ui-progress-fill" :style="{ transform: `scaleX(${percent / 100})` }" />
  </ProgressRoot>
</template>
