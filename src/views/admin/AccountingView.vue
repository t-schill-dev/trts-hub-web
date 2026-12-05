<script setup lang="ts">
// Finance: Invoices (every client, from the staff side) and Books (the link to the bookkeeping app).
// Both are one click in the menu under Finance; each has its own address.
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();
const heading = computed(() => (route.name === 'admin-accounting-books' ? 'Books' : 'Invoices'));
</script>

<template>
  <div class="record">
    <header class="page-head">
      <div>
        <h1>{{ heading }}</h1>
      </div>
    </header>
    <router-view />
  </div>
</template>
