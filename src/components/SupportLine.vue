<script setup lang="ts">
// Where to write when something broke that only we can fix. The button opens the person's own email
// app with the details filled in; they add a few words and send it. The plain address stays visible
// for where a mail link does not open.
import { site } from '../config/site';
import { supportMailto } from '../lib/problems';

const props = defineProps<{ text?: string }>();
const mailto = () => supportMailto(props.text);
</script>

<template>
  <span class="support-line">
    This one is on our side, not yours. Please let us know and we will help.
    <a class="button-link secondary" :href="mailto()">Report this problem by email</a>
    <span class="hint">It opens your email app with the details filled in. Add a few words about what you were doing, then send it. Or write to {{ site.supportEmail }}.</span>
  </span>
</template>
