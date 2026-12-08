<script setup lang="ts">
// One tooltip for the staff hub (DESIGN.md, "Tooltips"): a few words on hover or keyboard focus, after 400 ms.
// It never carries the only copy of something important, and a phone shows none (the labels stay visible there).
// Reka UI supplies the placement, the focus behavior and the aria wiring; the look is .ui-tooltip in ui.css.
import { computed } from 'vue';
import { TooltipContent, TooltipPortal, TooltipProvider, TooltipRoot, TooltipTrigger } from 'reka-ui';

const props = withDefaults(defineProps<{ text: string; side?: 'top' | 'right' | 'bottom' | 'left'; disabled?: boolean }>(), { side: 'top', disabled: false });
const touchOnly = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(hover: none)').matches;
const off = computed(() => props.disabled || touchOnly || !props.text);
</script>

<template>
  <TooltipProvider :delay-duration="400" :skip-delay-duration="200">
    <TooltipRoot :disabled="off">
      <TooltipTrigger as-child><slot /></TooltipTrigger>
      <TooltipPortal>
        <TooltipContent class="ui-tooltip" :side="side" :side-offset="6">{{ text }}</TooltipContent>
      </TooltipPortal>
    </TooltipRoot>
  </TooltipProvider>
</template>
