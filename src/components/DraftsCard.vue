<script setup lang="ts">
// Drafts on Today: text written for you from the portal's own data (no AI), for you to read, edit and send by hand.
// Nothing here is sent or shown to a client. "Copy text" puts it on the clipboard; "Sent" and "Discard" only tidy the list.
import { computed, ref } from 'vue';
import SortTh from './SortTh.vue';
import { compareValues, useColumnSort } from '../lib/useColumnSort';
import type { StaffDraft } from '../contract';
import { formatDateShort } from '../lib/format';
import BaseButton from '../ui/BaseButton.vue';

const props = defineProps<{ drafts: StaffDraft[]; busy: string; canEdit: boolean }>();
const sort = useColumnSort<'title' | 'kind' | 'made'>();
const sortedDrafts = computed(() => {
  const k = sort.key.value;
  if (!k) return props.drafts;
  const val = (d: StaffDraft) => (k === 'title' ? d.title : k === 'kind' ? KIND[d.kind] : Date.parse(d.createdAt));
  return props.drafts.map((d, i) => ({ d, i })).sort((a, b) => compareValues(val(a.d), val(b.d), sort.dir.value) || a.i - b.i).map((x) => x.d);
});
defineEmits<{ resolve: [id: string, status: 'sent' | 'discarded']; optOut: [d: StaffDraft] }>();

const copied = ref('');
async function copy(d: StaffDraft) {
  try {
    await navigator.clipboard.writeText(d.body);
    copied.value = d.id;
  } catch {
    copied.value = '';
  }
}
const KIND: Record<StaffDraft['kind'], string> = { welcome: 'Welcome', weekly_update: 'Weekly update', outreach: 'Outreach' };
// Outreach drafts open as a Gmail compose window, addressed and filled in. Gmail saves it as a draft; the owner reads it and sends it.
function gmailLink(d: StaffDraft): string {
  const to = typeof d.details.to === 'string' ? d.details.to : '';
  const q = new URLSearchParams({ view: 'cm', fs: '1', to, su: d.subject, body: d.body });
  return `https://mail.google.com/mail/?${q.toString()}`;
}
</script>

<template>
  <section class="panel drafts-card" aria-labelledby="drafts-h">
    <h2 id="drafts-h">Drafts to review</h2>
    <p class="hint">Written for you from what is in the portal. Nothing is sent. Edit the text, then send it yourself from Messages or your email.</p>
    <div class="data-wrap">
      <table class="data-table">
        <thead>
          <tr><SortTh label="Draft" :sorted="sort.ariaSort('title')" @sort="sort.click('title')" /><SortTh label="Kind" :sorted="sort.ariaSort('kind')" @sort="sort.click('kind')" /><SortTh label="Made" :sorted="sort.ariaSort('made')" @sort="sort.click('made', 'desc')" /><th scope="col" class="shrink"><span class="sr-only">Actions</span></th></tr>
        </thead>
        <tbody>
          <template v-for="d in sortedDrafts" :key="d.id">
            <tr>
              <th scope="row"><strong>{{ d.title }}</strong></th>
              <td>{{ KIND[d.kind] }}</td>
              <td>{{ formatDateShort(d.createdAt) }}</td>
              <td class="shrink">
                <a v-if="d.kind === 'outreach'" class="button-link secondary" :href="gmailLink(d)" target="_blank" rel="noopener noreferrer">Open in Gmail<span class="sr-only"> for {{ d.title }} (opens in a new tab)</span></a>
                <BaseButton type="button" variant="secondary" icon="link" @click="copy(d)">{{ copied === d.id ? 'Copied' : 'Copy text' }}<span class="sr-only"> of {{ d.title }}</span></BaseButton>
                <template v-if="canEdit">
                  <BaseButton type="button" variant="secondary" :disabled="busy === d.id" @click="$emit('resolve', d.id, 'sent')">Sent<span class="sr-only">: {{ d.title }}</span></BaseButton>
                  <BaseButton v-if="d.kind === 'outreach'" type="button" variant="secondary" :disabled="busy === d.id" icon="ban" title="Mark this contact do not contact and discard the draft, for someone who asked not to hear from you" @click="$emit('optOut', d)">Do not contact<span class="sr-only">: {{ d.title }}</span></BaseButton>
                  <BaseButton type="button" variant="secondary" :disabled="busy === d.id" @click="$emit('resolve', d.id, 'discarded')">Discard<span class="sr-only">: {{ d.title }}</span></BaseButton>
                </template>
              </td>
            </tr>
            <tr class="draft-text">
              <td colspan="4" class="wrap"><p v-if="d.kind === 'outreach' && typeof d.details.fit === 'string'" class="row-sub">Why this lead: {{ d.details.fit }}</p>
                <ul v-if="Array.isArray(d.details.research) && d.details.research.length" class="row-sub"><li v-for="r in (d.details.research as string[])" :key="r">{{ r }}</li></ul>
                <pre>{{ d.subject ? `Subject: ${d.subject}\n\n` : '' }}{{ d.body }}</pre></td>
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
