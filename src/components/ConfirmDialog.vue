<script setup lang="ts">
import BaseButton from '../ui/BaseButton.vue';
// A warning popup: says what would be lost or changed and asks once. Cancel is focused first, Escape cancels.
import { nextTick, ref, watch } from 'vue';

const props = defineProps<{ open: boolean; title: string; confirmLabel: string; busy?: boolean }>();
const emit = defineEmits<{ confirm: []; cancel: [] }>();
const cancelBtn = ref<{ $el?: HTMLElement } | null>(null);
watch(() => props.open, async (v) => {
  if (!v) return;
  await nextTick();
  (cancelBtn.value?.$el as HTMLElement | undefined)?.focus?.();
});
</script>

<template>
  <div v-if="open" class="dialog-backdrop" @keydown.esc="emit('cancel')" @click.self="emit('cancel')">
    <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-text">
      <h2 id="confirm-title">{{ title }}</h2>
      <div id="confirm-text"><slot /></div>
      <div class="row-actions">
        <BaseButton ref="cancelBtn" type="button" variant="secondary" icon="close" @click="emit('cancel')">Cancel</BaseButton>
        <BaseButton type="button" variant="caution" :disabled="busy" icon="check" @click="emit('confirm')">{{ confirmLabel }}</BaseButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dialog-backdrop { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; padding: 1rem; background: var(--scrim); }
.dialog { background: var(--white); border-radius: var(--radius-panel); padding: 1.5rem; max-width: 32rem; width: 100%; border: 1px solid var(--line); }
.dialog h2 { margin-top: 0; }
.dialog .row-actions { margin-top: 1rem; justify-content: flex-end; }
</style>
