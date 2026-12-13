<script setup lang="ts">
// Drafts on Today: text written for you from the portal's own data (no AI), for you to read, edit and send by hand.
// Nothing here is sent or shown to a client. "Copy text" puts it on the clipboard; "Sent" and "Discard" only tidy the list.
import { ref } from 'vue';
import type { StaffDraft } from '../contract';
import { formatDateShort } from '../lib/format';
import BaseButton from '../ui/BaseButton.vue';

defineProps<{ drafts: StaffDraft[]; busy: string; canEdit: boolean }>();
defineEmits<{ resolve: [id: string, status: 'sent' | 'discarded'] }>();

const copied = ref('');
async function copy(d: StaffDraft) {
  try {
    await navigator.clipboard.writeText(d.body);
    copied.value = d.id;
  } catch {
    copied.value = '';
  }
}
const KIND: Record<StaffDraft['kind'], string> = { welcome: 'Welcome', weekly_update: 'Weekly update' };
</script>

<template>
  <section class="panel drafts-card" aria-labelledby="drafts-h">
    <h2 id="drafts-h">Drafts to review</h2>
    <p class="hint">Written for you from what is in the portal. Nothing is sent. Edit the text, then send it yourself from Messages or your email.</p>
    <div class="data-wrap">
      <table class="data-table">
        <thead>
          <tr><th scope="col">Draft</th><th scope="col">Kind</th><th scope="col">Made</th><th scope="col" class="shrink"><span class="sr-only">Actions</span></th></tr>
        </thead>
        <tbody>
          <template v-for="d in drafts" :key="d.id">
            <tr>
              <th scope="row"><strong>{{ d.title }}</strong></th>
              <td>{{ KIND[d.kind] }}</td>
              <td>{{ formatDateShort(d.createdAt) }}</td>
              <td class="shrink">
                <BaseButton type="button" variant="secondary" icon="link" @click="copy(d)">{{ copied === d.id ? 'Copied' : 'Copy text' }}<span class="sr-only"> of {{ d.title }}</span></BaseButton>
                <template v-if="canEdit">
                  <BaseButton type="button" variant="secondary" :disabled="busy === d.id" @click="$emit('resolve', d.id, 'sent')">Sent<span class="sr-only">: {{ d.title }}</span></BaseButton>
                  <BaseButton type="button" variant="secondary" :disabled="busy === d.id" @click="$emit('resolve', d.id, 'discarded')">Discard<span class="sr-only">: {{ d.title }}</span></BaseButton>
                </template>
              </td>
            </tr>
            <tr class="draft-text">
              <td colspan="4" class="wrap"><pre>{{ d.subject ? `Subject: ${d.subject}\n\n` : '' }}{{ d.body }}</pre></td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.draft-text pre { margin: 0; font: inherit; white-space: pre-wrap; max-width: 60ch; color: var(--muted); }
</style>
