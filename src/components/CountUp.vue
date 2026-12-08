<script setup lang="ts">
// A whole number that counts up (or down) to its new value, so a change in the funnel is seen, not just swapped.
// No animation when the person asks for reduced motion, or where the browser cannot tell (tests).
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps<{ value: number; from?: number }>();
const shown = ref(props.from ?? props.value);
let frame = 0;
const still = () => typeof window === 'undefined' || typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function run(to: number) {
  cancelAnimationFrame(frame);
  if (still()) { shown.value = to; return; }
  const start = shown.value, t0 = performance.now(), ms = 650;
  const step = (now: number) => {
    const t = Math.min(1, (now - t0) / ms);
    shown.value = Math.round(start + (to - start) * (1 - Math.pow(1 - t, 4)));
    if (t < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}
onMounted(() => { if (shown.value !== props.value) run(props.value); });
watch(() => props.value, run);
onBeforeUnmount(() => cancelAnimationFrame(frame));
</script>

<template><span class="count-up">{{ shown }}</span></template>

<style scoped>.count-up { font-variant-numeric: tabular-nums; }</style>
