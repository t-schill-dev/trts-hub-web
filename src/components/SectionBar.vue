<script setup lang="ts">
// The bar of sub-pages at the top of a page (DESIGN.md, "Settings and option pages" and "Section bar"):
// one soft glass track with a borderless pill for each sub-page; the current one is a raised white pill, bold.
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
/** Centre the current pill inside the bar (phones). Only the bar scrolls sideways; the page itself never moves. */
function centreCurrent() {
  const el = strip.value;
  const pill = el?.querySelector<HTMLElement>('[aria-current="page"]');
  if (!el || !pill || el.scrollWidth <= el.clientWidth) return;
  const box = el.getBoundingClientRect();
  const at = pill.getBoundingClientRect();
  const left = el.scrollLeft + (at.left - box.left) - (el.clientWidth - at.width) / 2;
  if (typeof el.scrollTo === 'function') el.scrollTo({ left: Math.max(0, left) });
  else el.scrollLeft = Math.max(0, left);
}
// Watch the current key and the number of pills, each on its own. Pages pass a fresh items list on every render,
// so watching a new array here fired after every click and scrolled the whole page back up to this bar.
watch([() => props.current, () => props.items.length], async () => {
  await nextTick();
  centreCurrent();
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
/* One soft glass track holds every sub-page; no boxes and no outlines. The current page is a raised, lighter pill inside
   the track and is bold. Hover only tints. Items stay 44px tall so they are easy to hit. */
.section-bar {
  display: flex; flex-wrap: wrap; gap: 2px; margin: 0 0 1.25rem; max-width: 100%; width: fit-content; padding: 5px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--white) 55%, transparent);
  -webkit-backdrop-filter: blur(14px) saturate(1.15); backdrop-filter: blur(14px) saturate(1.15);
  box-shadow: 0 1px 2px rgba(31, 51, 69, .06), 0 8px 24px rgba(31, 51, 69, .06);
}
.section-link {
  display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 1.1rem;
  color: var(--navy); font-size: var(--text-body); font-weight: 400; text-decoration: none; white-space: nowrap;
  border: 0; border-radius: 999px; background: transparent;
  transition: background-color .18s ease-out, box-shadow .18s ease-out;
}
.section-link:hover { background: color-mix(in srgb, var(--navy) 7%, transparent); }
.section-link[aria-current='page'] { background: var(--white); font-weight: 700; box-shadow: 0 1px 3px rgba(31, 51, 69, .18); }
.section-link:focus-visible { outline: 3px solid var(--navy); outline-offset: 1px; }
.section-count { margin-left: .55rem; min-width: 1.4rem; padding: 0 .4rem; border-radius: 999px; background: var(--navy); color: var(--white); font-size: var(--text-caption); font-weight: 700; text-align: center; }
/* On a phone the pills stay on one line and scroll sideways, fading where more waits. */
@media (max-width: 767px) {
  .section-bar { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; width: auto; }
  .section-bar::-webkit-scrollbar { display: none; }
  .section-bar.has-more { -webkit-mask-image: linear-gradient(to right, currentColor calc(100% - 2.5rem), transparent); mask-image: linear-gradient(to right, currentColor calc(100% - 2.5rem), transparent); }
  .section-link { flex: none; }
}
@media (prefers-reduced-motion: reduce) { .section-link { transition: none; } }
</style>
