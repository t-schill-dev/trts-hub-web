<script setup lang="ts">
// The answers from the Tally intake form, for staff. Shown only when the client has answered. The text was
// cleaned by the API and is shown as plain text.
import { onMounted, ref } from 'vue';
import { adminApi, formatDateTime } from '../lib/adminApi';

const props = defineProps<{ organizationId: string }>();
const submissions = ref<Awaited<ReturnType<typeof adminApi.intakeAnswers>>>([]);
onMounted(async () => {
  submissions.value = await adminApi.intakeAnswers(props.organizationId).catch(() => []);
});
</script>

<template>
  <section v-if="submissions.length" class="card" aria-labelledby="intake-heading">
    <h2 id="intake-heading">What their project is about</h2>
    <div v-for="s in submissions" :key="s.id">
      <p class="hint">Intake form answered {{ formatDateTime(s.createdAt) }}</p>
      <dl class="intake-list">
        <template v-for="(a, i) in s.answers" :key="i">
          <dt>{{ a.label }}</dt>
          <dd>{{ a.value }}</dd>
        </template>
      </dl>
    </div>
  </section>
</template>

<style scoped>
.intake-list dt { font-weight: 700; margin-top: .75rem; }
.intake-list dd { margin: .125rem 0 0; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
