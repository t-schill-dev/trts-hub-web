<script setup lang="ts">
// Finance: Invoices (every client, from the staff side) and Books (the link to the bookkeeping app).
// Both are one click in the menu under Finance; each has its own address.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import SectionBar from '../../components/SectionBar.vue';
import BaseBreadcrumb from '../../ui/BaseBreadcrumb.vue';

const route = useRoute();
const heading = computed(() => (route.name === 'admin-accounting-books' ? 'Books' : 'Invoices'));
</script>

<template>
  <div class="record">
    <BaseBreadcrumb :items="[{ label: 'Finance', to: { name: 'admin-accounting-invoices' } }, { label: heading }]" />
    <header class="page-head">
      <div>
        <h1>{{ heading }}</h1>
      </div>
    </header>
    <SectionBar label="Finance pages" :current="String(route.name)" :items="[
      { key: 'admin-accounting-invoices', label: 'Invoices', to: { name: 'admin-accounting-invoices' } },
      { key: 'admin-accounting-books', label: 'Books', to: { name: 'admin-accounting-books' } },
    ]" />
    <router-view />
  </div>
</template>
