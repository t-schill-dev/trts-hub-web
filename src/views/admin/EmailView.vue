<script setup lang="ts">
// Inbox shell (plan: docs/phases/email-steps-and-rules-2026-12-08.md, step 1).
// Layout only: no mailbox is connected, nothing is read or sent, and no
// example mail is shown. Later steps fill the list and the reading pane.
// The sections are the section bar (DESIGN.md, "Section bar"): one box each, with its own address (?tab=).
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import SectionBar from '../../components/SectionBar.vue';
import DraftsCard from '../../components/DraftsCard.vue';
import { onMounted, ref } from 'vue';
import type { StaffDraft } from '../../contract';
import { adminApi, explain } from '../../lib/adminApi';
import { api, ApiError } from '../../lib/api';
import { useSession } from '../../stores/session';

type Tab = { key: string; label: string; empty: string };
const TABS: Tab[] = [
  { key: 'inbox', label: 'Inbox', empty: 'No mail yet. Incoming mail to your business mailbox will be listed here, each thread linked to its contact.' },
  { key: 'sent', label: 'Sent', empty: 'Nothing sent from the hub yet.' },
  { key: 'drafts', label: 'Drafts', empty: 'No drafts. A reply is always a draft until you press Send.' },
  { key: 'templates', label: 'Templates', empty: 'No templates yet. First contact, follow-up after a call and proposal sent come first.' },
];
const route = useRoute();
const tab = computed(() => TABS.find((t) => t.key === route.query.tab)?.key ?? 'inbox');
const items = TABS.map((t) => ({ key: t.key, label: t.label, to: { name: 'admin-email', query: t.key === 'inbox' ? {} : { tab: t.key } } }));
const session = useSession();
// Drafts the hub wrote for you (welcome after a Won deal, weekly client update, outreach to cold leads): read, edit and send by hand.
const drafts = ref<StaffDraft[]>([]);
const draftBusy = ref('');
const problem = ref('');
async function loadDrafts() {
  try {
    drafts.value = (await adminApi.staffDrafts()).drafts;
  } catch {
    drafts.value = [];
  }
}
// The real link to the mailbox (the API asks Gmail who the mailbox is; it never returns mail).
const mailbox = ref<{ connected: boolean; address: string; reason: string } | null>(null);
async function loadConnection() {
  try {
    const r = (await api('/admin/email/connection')) as { mailbox?: string | null };
    mailbox.value = { connected: true, address: r.mailbox ?? '', reason: '' };
  } catch (e) {
    mailbox.value = { connected: false, address: '', reason: e instanceof ApiError ? e.code : 'unreachable' };
  }
}
onMounted(() => {
  loadDrafts();
  loadConnection();
});
async function resolveDraft(id: string, status: 'sent' | 'discarded') {
  draftBusy.value = id;
  try {
    await adminApi.resolveDraft(id, status);
    drafts.value = drafts.value.filter((d) => d.id !== id);
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please try again.';
  } finally {
    draftBusy.value = '';
  }
}
// Someone asked not to hear from you: they are marked do not contact (kept off every list and rule), then the draft goes.
async function optOut(d: StaffDraft) {
  draftBusy.value = d.id;
  try {
    await adminApi.setDoNotContact(d.organizationId, true);
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please try again.';
    draftBusy.value = '';
    return;
  }
  await resolveDraft(d.id, 'discarded');
}
const emptyText = computed(() => (TABS.find((t) => t.key === tab.value) ?? TABS[0]!).empty);
</script>

<template>
  <div class="record">
    <header class="page-head">
      <h1>Email</h1>
    </header>
    <SectionBar :items="items" :current="tab" label="Email sections" />
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <DraftsCard v-if="tab === 'drafts' && drafts.length" :drafts="drafts" :busy="draftBusy" :can-edit="session.isOwner" @resolve="resolveDraft" @opt-out="optOut" />
    <p v-if="mailbox?.connected" class="notice" role="note">
      <strong>Connected</strong> to {{ mailbox.address || 'your mailbox' }}. Reading mail in the hub comes next; nothing is read or sent yet.
    </p>
    <p v-else-if="mailbox" class="notice" role="note">
      <strong>Not connected.</strong> This is the place for your business mailbox. Nothing is read or sent yet.
      <span class="reason">({{ mailbox.reason }})</span>
    </p>
    <div class="panes">
      <section class="pane list" aria-label="Messages">
        <p class="empty">{{ emptyText }}</p>
      </section>
      <section class="pane reading" aria-label="Reading pane">
        <p class="empty">Select a thread to read it. The contact, their stage and their notes will sit beside it.</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.notice { margin: 0 0 1rem; padding: .75rem 1rem; background: var(--sea-soft); border-radius: var(--radius-button); }
.panes { display: grid; grid-template-columns: minmax(16rem, 22rem) 1fr; gap: 1rem; min-height: 18rem; }
.pane { background: var(--white); border: 1px solid var(--line); border-radius: var(--radius-card); padding: 1.25rem; }
.empty { margin: 0; opacity: .8; }
@media (max-width: 48rem) { .panes { grid-template-columns: 1fr; min-height: 0; } }
</style>
