<script setup lang="ts">
// The bar of sub-pages at the top of a page (DESIGN.md, "Settings and option pages" and "Section bar"):
// one outlined bar, a square-cornered button for each sub-page, the current one filled and bold.
// Used wherever a page has more than one sub-page: Settings, a record's Sales and Client portal parts, the
// client page, Finance. On a phone the bar scrolls sideways and fades where more waits off the edge.
import { nextTick, onMounted, ref, watch } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

export interface SectionItem {
  key: string;
  label: string;
  to: RouteLocationRaw;
  /** "What needs you": shown beside the label only above zero. */
  count?: { n: number; words: string } | null;
}
const props = defineProps<{ items: SectionItem[]; current: string; label: string }>();

const strip = ref<HTMLElement | null>(null);
const more = ref(false);
function check() {
  const el = strip.value;
  more.value = !!el && el.scrollWidth - el.scrollLeft - el.clientWidth > 4;
}
watch(() => [props.current, props.items.length], async () => {
  await nextTick();
  strip.value?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
  check();
}, { flush: 'post' });
onMounted(check);
</script>

<template>
  <nav ref="strip" class="section-bar" :class="{ 'has-more': more }" :aria-label="label" @scroll.passive="check">
    <router-link v-for="i in items" :key="i.key" :to="i.to" class="section-link" :aria-current="current === i.key ? 'page' : undefined">{{ i.label }}<span v-if="i.count" class="section-count"><span aria-hidden="true">{{ i.count.n }}</span><span class="sr-only">{{ i.count.n }} {{ i.count.words }}</span></span></router-link>
  </nav>
</template>

<style scoped>
.section-bar {
  display: flex; gap: 4px; padding: 4px; margin: 1rem 0 1.25rem; max-width: 100%;
  background: var(--white); border: 1px solid var(--pebble); border-radius: var(--radius-button);
  overflow-x: auto; white-space: nowrap; width: fit-content;
}
.section-bar.has-more { -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 2.5rem), transparent); mask-image: linear-gradient(to right, #000 calc(100% - 2.5rem), transparent); }
.section-link {
  display: inline-flex; align-items: center; min-height: 44px; padding: 0 1rem;
  color: var(--navy); font-size: var(--text-body); font-weight: 400; text-decoration: none;
  border: 1px solid transparent; border-radius: 6px;
}
.section-link:hover { background: var(--ground); }
.section-link[aria-current='page'] { background: var(--ground); border-color: var(--line); font-weight: 700; }
.section-count { margin-left: .5rem; min-width: 1.4rem; padding: 0 .4rem; border-radius: 999px; border: 1px solid currentColor; font-size: var(--text-caption); font-weight: 700; text-align: center; }
</style>
