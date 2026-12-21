<script setup lang="ts">
// One email shown as the sender formatted it (links, pictures, basic layout), made safe first (lib/mailHtml.ts) and
// shown in a sandboxed frame: no scripts, no forms, links open in a new tab. Pictures from other sites stay hidden
// until the owner presses the picture button, because loading them tells the sender the mail was opened.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import BaseButton from '../ui/BaseButton.vue';
import { mailFrameDocument, sanitizeMailHtml } from '../lib/mailHtml';

const props = defineProps<{ html: string }>();
const showImages = ref(false);
const frame = ref<HTMLIFrameElement | null>(null);
const height = ref(120);
const safe = computed(() => sanitizeMailHtml(props.html, showImages.value));
const srcdoc = computed(() => mailFrameDocument(safe.value.html, showImages.value));
// Fit the frame to the message so the reading pane scrolls as one page. The frame has no scripts, so the page can read its height.
function fit() {
  const d = frame.value?.contentDocument;
  if (d?.body) height.value = Math.max(60, Math.min(d.documentElement.scrollHeight, 20000));
}
watch(srcdoc, () => void nextTick(fit));
// The pane can get wider or narrower (the mail menu folds away), which reflows the text: fit again.
let watcher: ResizeObserver | null = null;
onMounted(() => {
  if (frame.value && typeof ResizeObserver !== 'undefined') {
    watcher = new ResizeObserver(() => fit());
    watcher.observe(frame.value);
  }
});
onBeforeUnmount(() => watcher?.disconnect());
</script>

<template>
  <div class="mailhtml">
    <p v-if="!showImages && safe.blockedImages" class="hidden-pics" role="note">
      <span>{{ safe.blockedImages }} picture{{ safe.blockedImages === 1 ? '' : 's' }} hidden to protect your privacy.</span>
      <BaseButton type="button" variant="secondary" icon="eye" icon-only title="Show pictures" @click="showImages = true">Show pictures</BaseButton>
    </p>
    <iframe ref="frame" class="frame" title="Message" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" :srcdoc="srcdoc" :style="{ height: `${height}px` }" @load="fit"></iframe>
  </div>
</template>

<style scoped>
.frame { width: 100%; border: 0; display: block; background: transparent; }
.hidden-pics { display: flex; align-items: center; gap: .75rem; margin: 0 0 .5rem; font-size: .9em; color: var(--muted); }
.hidden-pics button { margin: 0; }
</style>
