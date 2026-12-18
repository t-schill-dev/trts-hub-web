<script setup lang="ts">
import { ref } from 'vue';
import BaseButton from '../ui/BaseButton.vue';
// The one filter toolbar for every staff list (owner rule, 17 Dec 2026): a single Filters button that opens
// every choice in one grouped panel, instead of a row of drop-downs or pill rows. The panel is hidden, not
// removed, so its controls stay in the page. Put a search box in `lead`, extra buttons or counts in `actions`,
// and each choice group in the default slot as <div class="fm-group"><span class="fm-label">…</span>…</div>.
//   <FilterMenu :active="2"><template #lead>…search…</template> <div class="fm-group">…</div></FilterMenu>
const props = withDefaults(defineProps<{ active?: number; startOpen?: boolean; label?: string }>(), { active: 0, startOpen: false, label: 'Filters' });
const open = ref(props.startOpen);
const panelId = `fm-${Math.random().toString(36).slice(2, 8)}`;
const toggle = ref<InstanceType<typeof BaseButton> | null>(null);
function close() {
  if (!open.value) return;
  open.value = false;
  toggle.value?.focus();
}
</script>

<template>
  <div class="filter-menu" @keydown.esc="close">
    <div class="fm-row">
      <slot name="lead" />
      <BaseButton ref="toggle" type="button" variant="secondary" class="fm-toggle" icon="sliders" :aria-expanded="open" :aria-controls="panelId" @click="open = !open">
        {{ label }}<span v-if="active" class="fm-badge">{{ active }}<span class="sr-only"> on</span></span>
      </BaseButton>
      <slot name="actions" />
    </div>
    <div v-show="open" :id="panelId" class="fm-panel" role="group" :aria-label="`${label} choices`">
      <slot />
    </div>
  </div>
</template>
