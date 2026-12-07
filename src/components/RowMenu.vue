<script setup lang="ts">
import BaseButton from '../ui/BaseButton.vue';
// A three-dot menu for one row. A button opens a short list of actions; Escape or a click elsewhere closes it.
// Each action is a plain button, so keyboard and screen reader use works without extra rules.
import { onBeforeUnmount, ref, watch } from 'vue';

export type RowAction = { label: string; danger?: boolean; disabled?: boolean; run: () => void };
const props = defineProps<{ label: string; actions: RowAction[]; disabled?: boolean }>();
const open = ref(false);
const root = ref<HTMLElement | null>(null);
const toggle = ref<InstanceType<typeof BaseButton> | null>(null);

function away(e: Event) {
  if (root.value && !root.value.contains(e.target as Node)) open.value = false;
}
function key(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    open.value = false;
    toggle.value?.focus();
  }
}
watch(open, (o) => {
  if (o) {
    document.addEventListener('click', away);
    document.addEventListener('keydown', key);
  } else {
    document.removeEventListener('click', away);
    document.removeEventListener('keydown', key);
  }
});
onBeforeUnmount(() => {
  document.removeEventListener('click', away);
  document.removeEventListener('keydown', key);
});
function pick(a: RowAction) {
  open.value = false;
  a.run();
}
void props;
</script>

<template>
  <span ref="root" class="row-menu">
    <BaseButton ref="toggle" type="button" variant="secondary" class="compact" icon="more" icon-only :disabled="disabled" :aria-expanded="open" aria-haspopup="true" @click="open = !open">{{ label }}</BaseButton>
    <ul v-if="open" class="row-menu-list">
      <li v-for="a in actions" :key="a.label">
        <BaseButton type="button" :variant="a.danger ? 'danger' : 'secondary'" class="menu-item" :disabled="a.disabled" @click="pick(a)">{{ a.label }}</BaseButton>
      </li>
    </ul>
  </span>
</template>

<style scoped>
.row-menu { position: relative; display: inline-block; }
.row-menu-list { position: absolute; right: 0; top: calc(100% + .25rem); z-index: 5; list-style: none; margin: 0; padding: .35rem; min-width: 9rem; background: var(--white, #fff); border: 1px solid var(--row-line); border-radius: 8px; box-shadow: 0 6px 18px color-mix(in srgb, var(--navy) 20%, transparent); }
.row-menu-list .menu-item { display: flex; width: 100%; min-height: 44px; justify-content: flex-start; background: transparent; border-color: transparent; text-align: left; }
.row-menu-list .menu-item:hover:not(:disabled), .row-menu-list .menu-item:focus-visible { background: var(--sand-bg); }
</style>
