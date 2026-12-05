<script setup lang="ts">
// A staff area from the plan that is not built yet. The menu item stays in
// place and opens this page, which says plainly what will be here.
import { computed } from 'vue';
import { STAFF_COMING_SOON } from '../../copy/staff';

const props = defineProps<{ area: string }>();
const page = computed(() => STAFF_COMING_SOON[props.area] ?? { title: 'Coming soon', text: '', parts: [] });
</script>

<template>
  <div class="record">
    <header class="page-head">
      <h1>{{ page.title }}</h1>
    </header>
    <nav v-if="page.tabs?.length" class="shell-tabs" :aria-label="`${page.title} sections`">
      <span v-for="t in page.tabs" :key="t" class="shell-tab" aria-disabled="true">{{ t }} <span class="row-sub">Soon</span></span>
    </nav>
    <section class="panel">
      <p><strong>Not built yet.</strong> {{ page.text }}</p>
      <template v-if="page.parts.length">
        <h2>What will be here</h2>
        <ul>
          <li v-for="p in page.parts" :key="p">{{ p }}</li>
        </ul>
      </template>
      <p>Until then, use <router-link :to="{ name: 'admin-pipeline' }">Pipeline</router-link> and
        <router-link :to="{ name: 'admin-contacts' }">Contacts</router-link>.</p>
    </section>
  </div>
</template>

<style scoped>
.shell-tabs { display: flex; flex-wrap: wrap; gap: .25rem 1.25rem; border-bottom: 1px solid var(--row-line); margin-bottom: 1rem; }
.shell-tab { padding: .6rem 0; cursor: default; }
</style>
