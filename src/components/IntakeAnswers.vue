<script setup lang="ts">
// The answers from the Tally intake form, for staff. The panel is always shown; until the client has answered it
// says how answers arrive. The text was cleaned by the API and is shown as plain text.
import { onMounted, ref } from 'vue';
import { adminApi, formatDateTime } from '../lib/adminApi';

const props = defineProps<{ organizationId: string; bare?: boolean }>();
const submissions = ref<Awaited<ReturnType<typeof adminApi.intakeAnswers>>>([]);
const loaded = ref(false);
onMounted(async () => {
  submissions.value = await adminApi.intakeAnswers(props.organizationId).catch(() => []);
  loaded.value = true;
});
</script>

<template>
  <component :is="bare ? 'div' : 'section'" :class="{ card: !bare }" aria-labelledby="intake-heading">
    <component :is="bare ? 'h3' : 'h2'" id="intake-heading">What their project is about</component>
    <p v-if="!loaded" role="status" class="hint">Loading…</p>
    <p v-else-if="!submissions.length" class="hint intake-empty">
      No answers yet. They arrive here on their own when the client submits the intake form with the same email address they use for the portal (the form sends them in through the Tally webhook). Nothing needs to be typed in by hand.
    </p>
    <div v-for="s in submissions" :key="s.id">
      <p class="hint">Intake form answered {{ formatDateTime(s.createdAt) }}</p>
      <dl class="intake-list">
        <template v-for="(a, i) in s.answers" :key="i">
          <dt>{{ a.label }}</dt>
          <dd>{{ a.value }}</dd>
        </template>
      </dl>
    </div>
  </component>
</template>

<style scoped>
.intake-list dt { font-weight: 700; margin-top: .75rem; }
.intake-list dd { margin: .125rem 0 0; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
