<script setup lang="ts">
// Finance: Invoices (every client, from the staff side) and Books (the link to the bookkeeping app).
// Both are one click in the menu under Finance, so the page has no second bar of its own.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import BaseBreadcrumb from '../../ui/BaseBreadcrumb.vue';

const route = useRoute();
const heading = computed(() => (route.name === 'admin-accounting-books' ? 'Books' : 'Invoices'));
</script>

<template>
  <div class="record">
    <BaseBreadcrumb :items="[{ label: 'Finance', to: { name: 'admin-accounting-invoices' } }, { label: heading }]" />
    <header class="page-head tight">
      <div>
        <h1>{{ heading }}</h1>
      </div>
    </header>
    <router-view />
  </div>
</template>
