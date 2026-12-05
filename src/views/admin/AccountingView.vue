<script setup lang="ts">
// Accounting: the money side of the hub. Invoices (every client, from the staff side) and Books (the
// link to the bookkeeping app). Each tab is its own address, so a reload or a shared link keeps the tab.
import { useRoute } from 'vue-router';

const route = useRoute();
const tabs = [
  { name: 'admin-accounting-invoices', label: 'Invoices' },
  { name: 'admin-accounting-books', label: 'Books' },
] as const;
</script>

<template>
  <div class="record">
    <header class="page-head">
      <div>
        <h1>Accounting</h1>
      </div>
    </header>
    <nav class="acct-tabs" aria-label="Accounting sections">
      <router-link
        v-for="t in tabs"
        :key="t.name"
        :to="{ name: t.name }"
        class="acct-tab"
        :aria-current="route.name === t.name ? 'page' : undefined"
      >{{ t.label }}</router-link>
    </nav>
    <router-view />
  </div>
</template>

<style scoped>
.acct-tabs { display: flex; gap: 1.25rem; border-bottom: 1px solid var(--row-line); margin-bottom: 1rem; }
.acct-tab { padding: .6rem 0; min-height: 44px; display: inline-flex; align-items: center; color: inherit; text-decoration: none; border-bottom: 3px solid transparent; }
.acct-tab[aria-current='page'] { font-weight: 700; border-bottom-color: currentColor; }
.acct-tab:hover { text-decoration: underline; }
</style>
