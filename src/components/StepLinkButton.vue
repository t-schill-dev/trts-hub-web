<script setup lang="ts">
// An external step's link. It opens in a new tab (said for screen readers
// too), and tells the API it was opened so the step reads "Waiting on ...".
import PortalIcon from './PortalIcon.vue';
import { clientApi } from '../lib/clientApi';
import { copy, linkButton } from '../copy/client';
import type { LinkSlot, SigningProvider } from '../contract';

const props = defineProps<{
  step: { id: string; title: string; link: string; linkSlot?: LinkSlot | null; signingProvider: SigningProvider | null };
}>();
const emit = defineEmits<{ opened: [] }>();

async function noteOpened() {
  try {
    await clientApi.opened(props.step.id);
    emit('opened');
  } catch {
    // The link still opens; the status catches up when the owner marks it done.
  }
}
</script>

<template>
  <a class="main-button" :href="step.link" target="_blank" rel="noopener noreferrer" @click="noteOpened">
    {{ linkButton(step) }} <PortalIcon name="external" /><span class="sr-only"> {{ copy.newTab }}</span>
  </a>
</template>
