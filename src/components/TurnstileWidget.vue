<script setup lang="ts">
// The Cloudflare bot check box. Emits a token when the check passes and null when it expires or fails.
// The token works once: call reset() (through the template ref) after it was sent.
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { loadTurnstile, type TurnstileApi } from '../lib/turnstile';

const props = defineProps<{ siteKey: string }>();
const emit = defineEmits<{ token: [value: string | null]; unavailable: [] }>();

const el = ref<HTMLElement | null>(null);
let api: TurnstileApi | null = null;
let id: string | null = null;

onMounted(async () => {
  try {
    api = await loadTurnstile();
  } catch {
    emit('unavailable'); // blocked: the screen says so instead of waiting for a box that never comes
    return;
  }
  if (!el.value) return;
  id = api.render(el.value, {
    sitekey: props.siteKey,
    callback: (t: string) => emit('token', t),
    'expired-callback': () => emit('token', null),
    'error-callback': () => emit('token', null),
  });
});

function reset() {
  emit('token', null);
  if (api && id !== null) api.reset(id);
}
defineExpose({ reset });

onBeforeUnmount(() => {
  if (api && id !== null) api.remove(id);
});
</script>

<template>
  <div ref="el" class="turnstile" aria-label="Security check"></div>
</template>
