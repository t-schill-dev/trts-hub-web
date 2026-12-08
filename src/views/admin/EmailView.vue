<script setup lang="ts">
// Inbox shell (plan: docs/phases/email-steps-and-rules-2026-12-08.md, step 1).
// Layout only: no mailbox is connected, nothing is read or sent, and no
// example mail is shown. Later steps fill the list and the reading pane.
// The sections are the section bar (DESIGN.md, "Section bar"): one box each, with its own address (?tab=).
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import SectionBar from '../../components/SectionBar.vue';

type Tab = { key: string; label: string; empty: string };
const TABS: Tab[] = [
  { key: 'inbox', label: 'Inbox', empty: 'No mail yet. Incoming mail to hello@ will be listed here, each thread linked to its contact.' },
  { key: 'sent', label: 'Sent', empty: 'Nothing sent from the hub yet.' },
  { key: 'drafts', label: 'Drafts', empty: 'No drafts. A reply is always a draft until you press Send.' },
  { key: 'templates', label: 'Templates', empty: 'No templates yet. First contact, follow-up after a call and proposal sent come first.' },
];
const route = useRoute();
const tab = computed(() => TABS.find((t) => t.key === route.query.tab)?.key ?? 'inbox');
const items = TABS.map((t) => ({ key: t.key, label: t.label, to: { name: 'admin-email', query: t.key === 'inbox' ? {} : { tab: t.key } } }));
const emptyText = computed(() => (TABS.find((t) => t.key === tab.value) ?? TABS[0]!).empty);
</script>

<template>
  <div class="record">
    <header class="page-head">
      <h1>Email</h1>
    </header>
    <p class="notice" role="note">
      <strong>Not connected.</strong> This is the place for your hello@ mailbox. Nothing is read or sent yet.
    </p>
    <SectionBar :items="items" :current="tab" label="Email sections" />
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
