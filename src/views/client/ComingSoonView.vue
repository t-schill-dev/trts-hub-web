<script setup lang="ts">
// Areas that arrive in later phases. The menu never changes, so each opens
// this calm page instead of disappearing.
import { computed } from 'vue';
import { COMING_SOON } from '../../copy/client';

const props = defineProps<{ area: string }>();
const page = computed(() => COMING_SOON[props.area] ?? { title: 'Coming soon', text: '' });
</script>

<template>
  <h1>{{ page.title }}</h1>
  <section class="panel">
    <p><strong>Coming soon:</strong> {{ page.text }}</p>
    <p>For now, everything you need is on <router-link :to="{ name: 'home' }">Home</router-link>.</p>
  </section>
</template>
