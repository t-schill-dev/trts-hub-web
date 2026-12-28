<script setup lang="ts">
// The first-login guide (see lib/portalTour.ts). A calm card at the bottom of the screen, never a full-screen
// block: the person can still read the page behind it. Skip on every card, Back and Next, and "Step 2 of 10" in
// words, so it is clear how long it is. Escape skips. Focus moves to the card's heading on each card.
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import BaseButton from '../ui/BaseButton.vue';
import { markTourSeen, tour, tourSeen, tourStops, startTour } from '../lib/portalTour';
import { site } from '../config/site';

const props = defineProps<{ email: string }>();
const emit = defineEmits<{ target: [string | null] }>();
const stops = tourStops(site.ownerFirstName);
const stop = computed(() => stops[tour.index]!);
const last = computed(() => tour.index === stops.length - 1);
const heading = ref<HTMLElement | null>(null);

onMounted(() => {
  if (props.email && !tourSeen(props.email)) startTour();
});
watch(() => [tour.open, tour.index] as const, async ([open]) => {
  emit('target', open ? stop.value.target : null);
  if (!open) return;
  await nextTick();
  heading.value?.focus({ preventScroll: true });
}, { immediate: true });

function close() {
  tour.open = false;
  markTourSeen(props.email);
}
const next = () => (last.value ? close() : tour.index++);
const back = () => { if (tour.index > 0) tour.index--; };
</script>

<template>
  <div v-if="tour.open" class="tour-card" role="dialog" aria-modal="false" aria-labelledby="tour-title" aria-describedby="tour-text" @keydown.esc="close">
    <p class="tour-count">Step {{ tour.index + 1 }} of {{ stops.length }}</p>
    <h2 id="tour-title" ref="heading" tabindex="-1">{{ stop.title }}</h2>
    <p id="tour-text">{{ stop.text }}</p>
    <div class="row-actions">
      <BaseButton v-if="!last" type="button" variant="secondary" icon="close" @click="close">Skip the guide</BaseButton>
      <BaseButton v-if="tour.index > 0" type="button" variant="secondary" icon="arrowLeft" @click="back">Back</BaseButton>
      <BaseButton type="button" :icon="last ? 'check' : 'arrowRight'" @click="next">{{ last ? 'Done' : 'Next' }}</BaseButton>
    </div>
  </div>
</template>

<style scoped>
.tour-card {
  position: fixed; z-index: 90; right: 1rem; bottom: 1rem; max-width: 24rem; width: calc(100% - 2rem);
  background: var(--white); border: 1px solid var(--line); border-radius: var(--radius-panel);
  box-shadow: 0 8px 24px rgb(0 0 0 / 12%); padding: 1rem 1.25rem;
}
.tour-card h2 { margin: 0 0 .35rem; font-size: var(--text-subtitle); }
.tour-card h2:focus { outline: none; }
.tour-card h2:focus-visible { outline: 3px solid var(--navy); outline-offset: 2px; }
.tour-count { margin: 0 0 .25rem; color: var(--muted); font-size: var(--text-caption); }
.tour-card .row-actions { justify-content: flex-end; flex-wrap: wrap; margin-top: .75rem; }
/* Above the phone tab bar */
@media (max-width: 767px) { .tour-card { bottom: 5rem; } }
</style>
