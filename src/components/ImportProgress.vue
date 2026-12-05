<script setup lang="ts">
// Staff only. A bar that fills while an import runs, then ends on a clear count. The server answers once, so
// the fill is an honest estimate (it eases toward 90 percent and waits); the words say what is happening.
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { reducedMotion } from '../lib/motion';

const props = defineProps<{ running: boolean; rows: number }>();
const fill = ref(0);
let timer: ReturnType<typeof setInterval> | undefined;
const stop = () => { if (timer) { clearInterval(timer); timer = undefined; } };
watch(() => props.running, (on) => {
  stop();
  if (on) {
    fill.value = reducedMotion() ? 0.5 : 0.05;
    if (!reducedMotion()) {
      const total = Math.max(1500, props.rows * 12);
      const t0 = Date.now();
      timer = setInterval(() => { fill.value = 0.05 + 0.85 * (1 - Math.pow(1 - Math.min(1, (Date.now() - t0) / total), 2)); }, 100);
    }
  } else {
    fill.value = 1;
  }
}, { immediate: true });
onBeforeUnmount(stop);
const style = computed(() => ({ transform: `scaleX(${fill.value})` }));
</script>

<template>
  <div v-if="running || fill === 1" class="import-progress">
    <div class="m-bar" aria-hidden="true"><div class="m-fill" :style="style"></div></div>
    <p role="status">{{ running ? `Adding ${rows} rows…` : 'All rows are in.' }}</p>
  </div>
</template>

<style scoped>
.import-progress { margin: 1rem 0; }
.import-progress p { margin: 0.5rem 0 0; }
</style>
