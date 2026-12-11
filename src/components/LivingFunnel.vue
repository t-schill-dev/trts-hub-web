<script setup lang="ts">
// The pipeline as one funnel that tapers stage by stage. Each slice is as wide as its stage and narrows toward the
// next one, so the drop-off can be seen before it is read. Changing a filter morphs the slices (no redraw), and the
// first load opens them top-down. Every slice is a button that hides or shows its stage (DESIGN.md, "Funnel").
import { computed, onMounted, ref } from 'vue';
import ToggleButton from '../ui/ToggleButton.vue';
import CountUp from './CountUp.vue';
import { formatMoney } from '../lib/format';

export interface FunnelStageRow {
  stage: string; name: string; categoryLabel: string; category: string;
  n: number; value: number; on: boolean; color: string;
  /** Several stages behind one slice (Lost), for the Contacts link. */
  stages?: string[];
  /** A flat bar below the funnel (Later, Lost): not part of the taper. */
  flat?: boolean;
}
const props = defineProps<{ rows: FunnelStageRow[] }>();
const emit = defineEmits<{ (e: 'pick', stage: string): void }>();

const open = ref(false);   // false until the first frame, so the slices can open from nothing
const settled = ref(false); // the stagger belongs to the first opening only
onMounted(() => {
  requestAnimationFrame(() => requestAnimationFrame(() => { open.value = true; }));
  setTimeout(() => { settled.value = true; }, 1100);
});

const widest = computed(() => Math.max(1, ...props.rows.filter((r) => r.on).map((r) => r.n)));
const frac = (r: FunnelStageRow) => Math.max(0.12, r.n / widest.value);
const slices = computed(() => props.rows.map((r, i) => {
  const w1 = frac(r);
  const next = props.rows[i + 1];
  const w2 = r.flat ? w1 : next && !next.flat ? Math.min(w1, frac(next)) : w1 * 0.72;
  return { ...r, w1: open.value ? w1 : 0, w2: open.value ? w2 : 0 };
}));
</script>

<template>
  <div class="living" :class="{ settled }">
    <div class="funnel-line funnel-head">
      <div class="funnel-row-head"><span>Stage</span><span /><span class="head-value">Value</span></div>
      <span class="head-gap" aria-hidden="true" />
    </div>
    <div v-for="(s, i) in slices" :key="s.stage" class="funnel-line" :class="{ 'flat-start': s.flat && !slices[i - 1]?.flat }">
      <ToggleButton class="funnel-row" :aria-pressed="s.on" @click="emit('pick', s.stage)">
        <span class="funnel-name">
          <strong>{{ s.name }}</strong>
          <small>{{ s.categoryLabel }}</small>
        </span>
        <span class="funnel-track">
          <span class="funnel-shape" :class="{ light: s.category === 'lead' }" :style="{ '--w1': s.w1, '--w2': s.w2, '--i': i, background: s.color }" />
          <strong class="funnel-count" :class="{ light: s.category === 'lead' }"><CountUp :value="s.n" :from="0" /></strong>
        </span>
        <span class="funnel-money">{{ formatMoney(s.value) }}<small v-if="s.stage === 'won'">won</small><small v-else-if="s.category === 'opportunity'">open</small></span>
      </ToggleButton>
      <slot name="link" :row="s" />
    </div>
  </div>
</template>

<style scoped>
@property --w1 { syntax: '<number>'; inherits: true; initial-value: 0; }
@property --w2 { syntax: '<number>'; inherits: true; initial-value: 0; }
.living { display: grid; gap: 3px; margin-top: 1rem; }
.funnel-head { min-height: 0; color: var(--muted); font-size: var(--text-caption); font-weight: 700; }
.funnel-row-head { display: grid; grid-template-columns: 8rem 1fr 7rem; gap: .5rem; padding-bottom: .25rem; }
.head-value { text-align: right; }
.head-gap { width: 44px; }
.funnel-line.flat-start { margin-top: .75rem; padding-top: .75rem; border-top: 1px dashed var(--row-line); }
.funnel-line { display: grid; grid-template-columns: 1fr auto; gap: .5rem; align-items: center; }
.funnel-row { display: grid; grid-template-columns: 8rem 1fr 7rem; gap: .5rem; align-items: center; background: none; border: 0; padding: 0; margin: 0; min-height: 60px; text-align: left; color: inherit; font: inherit; cursor: pointer; }
.funnel-row:hover:not(:disabled), .funnel-row:active:not(:disabled) { background: none; color: inherit; transform: none; } /* no hover fill: the global button hover would turn the whole row navy */
.funnel-row[aria-pressed='false']:hover:not(:disabled) { color: var(--muted); }
.funnel-row:focus-visible { outline: 3px solid var(--navy); outline-offset: 2px; }
.funnel-name strong, .funnel-money small { display: block; }
.funnel-name small { display: block; color: var(--muted); font-weight: 400; }
.funnel-money { text-align: right; font-weight: 700; }
.funnel-money small { color: var(--muted); font-weight: 400; }
.funnel-track { position: relative; display: block; height: 60px; }
/* The slice: a trapezoid from this stage's width down to the next one's. The widths are numbers, so they can move. */
.funnel-shape {
  position: absolute; inset: 0; display: block;
  clip-path: polygon(calc(50% - var(--w1) * 50%) 0, calc(50% + var(--w1) * 50%) 0, calc(50% + var(--w2) * 50%) 100%, calc(50% - var(--w2) * 50%) 100%);
  transition: --w1 .6s cubic-bezier(.2,.8,.2,1), --w2 .6s cubic-bezier(.2,.8,.2,1), opacity .25s;
}
.living:not(.settled) .funnel-shape { transition-delay: calc(var(--i) * 90ms), calc(var(--i) * 90ms), 0s; }
.funnel-count { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: var(--white); font-size: var(--text-subtitle); pointer-events: none; }
.funnel-count.light { color: var(--navy); }
.funnel-row[aria-pressed='false'] { color: var(--muted); }
.funnel-row[aria-pressed='false'] .funnel-shape { opacity: .25; }
.funnel-row[aria-pressed='false'] .funnel-count { color: var(--muted); }
@media (max-width: 639px) {
  .funnel-head { display: none; }
  .funnel-line { grid-template-columns: 1fr; gap: .25rem; margin-bottom: .75rem; }
  .funnel-row { grid-template-columns: 1fr auto; grid-template-areas: 'name money' 'track track'; row-gap: .25rem; }
  .funnel-name { grid-area: name; } .funnel-money { grid-area: money; } .funnel-track { grid-area: track; height: 52px; }
}
@media (prefers-reduced-motion: reduce) { .funnel-shape { transition: none; } }
</style>
