<script setup lang="ts">
// One breadcrumb for every staff sub-page (DESIGN.md, "Breadcrumb"). Every crumb but the last is a link; the last is
// the current page, plain text. On a phone only the parent is shown, with a back arrow, because the page title
// already says where you are. Keyboard use needs no extra code: the crumbs are ordinary links.
import { computed } from 'vue';
import type { RouteLocationRaw } from 'vue-router';
import PortalIcon from '../components/PortalIcon.vue';

export interface Crumb {
  label: string;
  /** Omit on the last crumb: it is the page you are on. */
  to?: RouteLocationRaw;
}
const props = defineProps<{ items: Crumb[] }>();
/** The nearest linked crumb: what the phone shows with a back arrow. */
const parentIndex = computed(() => {
  for (let i = props.items.length - 1; i >= 0; i--) if (props.items[i]!.to) return i;
  return -1;
});
</script>

<template>
  <nav class="breadcrumb" aria-label="Breadcrumb">
    <ol>
      <li v-for="(c, i) in items" :key="i" :class="{ parent: i === parentIndex }">
        <router-link v-if="c.to && i < items.length - 1" :to="c.to" :title="c.label.length > 28 ? c.label : undefined">
          <PortalIcon v-if="i === parentIndex" class="back-arrow" name="arrowLeft" /><span class="crumb-text">{{ c.label }}</span>
        </router-link>
        <span v-else class="crumb-here" aria-current="page" :title="c.label.length > 40 ? c.label : undefined">{{ c.label }}</span>
        <PortalIcon v-if="i < items.length - 1" class="sep" name="chevron" />
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.breadcrumb { margin: 0 0 1rem; font-size: var(--text-ui); }
ol { display: flex; flex-wrap: wrap; align-items: center; gap: .125rem .375rem; list-style: none; margin: 0; padding: 0; }
li { display: inline-flex; align-items: center; gap: .375rem; min-width: 0; }
a { display: inline-flex; align-items: center; gap: .375rem; min-height: 32px; padding: 0 .5rem; margin: 0 -.5rem; border-radius: var(--radius-input); color: var(--navy); text-decoration: none; }
a:hover { background: var(--sea-soft); }
a .crumb-text { text-decoration: underline; text-decoration-color: var(--sea); text-underline-offset: 3px; text-decoration-thickness: 1px; }
a:hover .crumb-text { text-decoration-color: var(--navy); }
.crumb-here { font-weight: 700; color: var(--navy); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 28ch; }
/* The chevron points right between crumbs. */
.sep { width: 1rem; height: 1rem; color: var(--muted); transform: rotate(-90deg); flex: none; }
.back-arrow { display: none; width: 1.1rem; height: 1.1rem; }
@media (max-width: 639px) {
  .breadcrumb { margin-bottom: .5rem; }
  li:not(.parent) { display: none; }
  li.parent a { min-height: 44px; font-weight: 700; }
  li.parent .back-arrow { display: inline-block; }
  li.parent .sep { display: none; }
}
</style>
