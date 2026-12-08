<script setup lang="ts">
// Inbox shell (plan: docs/phases/email-steps-and-rules-2026-12-08.md, step 1).
// Layout only: no mailbox is connected, nothing is read or sent, and no
// example mail is shown. Later steps fill the list and the reading pane.
import { ref } from 'vue';
import BaseButton from '../../ui/BaseButton.vue';

type Tab = { key: string; label: string; empty: string };
const TABS: Tab[] = [
  { key: 'inbox', label: 'Inbox', empty: 'No mail yet. Incoming mail to hello@ will be listed here, each thread linked to its contact.' },
  { key: 'sent', label: 'Sent', empty: 'Nothing sent from the hub yet.' },
  { key: 'drafts', label: 'Drafts', empty: 'No drafts. A reply is always a draft until you press Send.' },
  { key: 'templates', label: 'Templates', empty: 'No templates yet. First contact, follow-up after a call and proposal sent come first.' },
];
const tab = ref('inbox');
const emptyText = () => (TABS.find((t) => t.key === tab.value) ?? TABS[0]!).empty;
</script>

<template>
  <div class="record">
    <header class="page-head">
      <h1>Email</h1>
    </header>
    <p class="notice" role="note">
      <strong>Not connected.</strong> This is the place for your hello@ mailbox. Nothing is read or sent yet.
    </p>
    <nav class="shell-tabs" aria-label="Email sections">
      <BaseButton
        v-for="t in TABS"
        :key="t.key"
        type="button"
        variant="link"
        class="shell-tab"
        :class="{ current: tab === t.key }"
        :aria-current="tab === t.key ? 'page' : undefined"
        @click="tab = t.key"
      >{{ t.label }}</BaseButton>
    </nav>
    <div class="panes">
      <section class="pane list" aria-label="Messages">
        <p class="empty">{{ emptyText() }}</p>
      </section>
      <section class="pane reading" aria-label="Reading pane">
        <p class="empty">Select a thread to read it. The contact, their stage and their notes will sit beside it.</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.notice { margin: 0 0 1rem; padding: .6rem .8rem; border: 1px solid var(--row-line); border-radius: .5rem; }
.shell-tabs { display: flex; flex-wrap: wrap; gap: .25rem 1.25rem; border-bottom: 1px solid var(--row-line); margin-bottom: 1rem; }
.shell-tab { padding: .6rem 0; border-bottom: 2px solid transparent; }
.shell-tab.current { border-bottom-color: currentColor; font-weight: 600; }
.panes { display: grid; grid-template-columns: minmax(16rem, 22rem) 1fr; gap: 1rem; min-height: 18rem; }
.pane { border: 1px solid var(--row-line); border-radius: .5rem; padding: 1rem; }
.empty { margin: 0; opacity: .8; }
@media (max-width: 48rem) { .panes { grid-template-columns: 1fr; min-height: 0; } }
</style>
