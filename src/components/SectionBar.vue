<script setup lang="ts">
// The bar of sub-pages at the top of a page (DESIGN.md, "Settings and option pages" and "Section bar"):
// a row of boxes, one outlined box for each sub-page, the current one filled navy and bold.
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
/* Each sub-page is its own box: white, 1px control edge, 10px radius. The current box is filled navy. */
.section-bar {
  display: flex; flex-wrap: wrap; gap: .5rem; margin: 1rem 0 1.5rem; max-width: 100%;
}
.section-link {
  display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: 0 1.25rem;
  color: var(--navy); font-size: var(--text-body); font-weight: 400; text-decoration: none; white-space: nowrap;
  background: var(--white); border: 1px solid var(--pebble); border-radius: var(--radius-button);
  transition: background-color .15s ease-out, border-color .15s ease-out, color .15s ease-out;
}
.section-link:hover { background: var(--sea-soft); border-color: var(--navy); }
.section-link[aria-current='page'] { background: var(--navy); border-color: var(--navy); color: var(--white); font-weight: 700; }
.section-link[aria-current='page']:hover { background: var(--navy-hover); }
.section-count { margin-left: .6rem; min-width: 1.4rem; padding: 0 .4rem; border-radius: 999px; border: 1px solid currentColor; font-size: var(--text-caption); font-weight: 700; text-align: center; }
/* On a phone the boxes stay on one line and scroll sideways, fading where more waits. */
@media (max-width: 767px) {
  .section-bar { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
  .section-bar::-webkit-scrollbar { display: none; }
  .section-bar.has-more { -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 2.5rem), transparent); mask-image: linear-gradient(to right, #000 calc(100% - 2.5rem), transparent); }
  .section-link { flex: none; }
}
@media (prefers-reduced-motion: reduce) { .section-link { transition: none; } }
</style>
