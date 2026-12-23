<script setup lang="ts">
// A calm problem message. When only we can fix it, it also says where to write.
import SupportLine from './SupportLine.vue';

defineProps<{ text: string; help?: boolean }>();
</script>

<template>
  <p v-if="text" class="problem" role="alert">
    {{ text }}
    <template v-if="help"><br /><SupportLine :text="text" /></template>
  </p>
</template>
