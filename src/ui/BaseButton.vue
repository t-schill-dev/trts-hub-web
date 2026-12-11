<script setup lang="ts">
// One button for the whole hub, built on Reka UI's Primitive. `variant` replaces the loose class names
// (secondary, danger, caution, link). Everything else (type, disabled, click, aria-*, extra classes) passes
// straight through to the <button>, so it behaves exactly like a plain button. As before, a button with no
// type inside a form submits it. `icon` adds a decorative icon before the label (the label always stays, so the
// meaning never depends on the picture). `iconOnly` shows just the icon as a square 44 px button; the label stays
// in the page for screen readers.
import { ref } from 'vue';
import { Primitive } from 'reka-ui';
import PortalIcon, { PATHS } from '../components/PortalIcon.vue';

withDefaults(defineProps<{ variant?: 'primary' | 'secondary' | 'danger' | 'caution' | 'link'; icon?: keyof typeof PATHS; iconOnly?: boolean }>(), { variant: 'primary' });

// A parent that holds a ref to this component can still call focus() (for example to return focus after a form closes).
const el = ref<{ $el: HTMLElement } | null>(null);
defineExpose({ focus: () => el.value?.$el.focus() });
</script>

<template>
  <Primitive ref="el" as="button" :class="[variant === 'primary' ? undefined : variant, iconOnly ? 'icon-only' : undefined]">
    <PortalIcon v-if="icon" :name="icon" />
    <span v-if="iconOnly" class="sr-only"><slot /></span>
    <slot v-else />
  </Primitive>
</template>
