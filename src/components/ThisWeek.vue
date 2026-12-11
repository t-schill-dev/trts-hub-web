<script setup lang="ts">
// "This week" on client Home: the newest note the owner wrote, and the earlier ones in a list.
// Shown only when a note exists. Nothing is generated; the owner writes every note.
import { computed, onMounted, ref } from 'vue';
import { clientApi } from '../lib/clientApi';
import { formatDate } from '../lib/format';
import type { z } from 'zod';
import type { weeklyUpdateRecord } from '../contract';

type Note = z.infer<typeof weeklyUpdateRecord>;
const notes = ref<Note[]>([]);
onMounted(async () => {
  try {
    notes.value = (await clientApi.weeklyUpdates()).updates;
  } catch {
    notes.value = []; // a missing note never blocks Home
  }
});
const latest = computed(() => notes.value[0] ?? null);
const earlier = computed(() => notes.value.slice(1));
// A long note shows its first paragraph; the rest sits behind "Read the full note".
const firstParagraph = (n: Note) => n.summary.split(/\n\s*\n/)[0] ?? '';
const restOf = (n: Note) => n.summary.slice(firstParagraph(n).length).trim();
const isLong = (n: Note) => restOf(n).length > 0 || parts(n).length > 0;
const parts = (n: Note) =>
  [
    { key: 'progress', label: 'Progress', text: n.progress },
    { key: 'next', label: 'Next milestone', text: n.nextMilestone },
    { key: 'decisions', label: 'Decisions needed from you', text: n.decisionsNeeded },
  ].filter((x) => x.text);
</script>

<template>
  <section v-if="latest" class="panel this-week" aria-labelledby="this-week-h">
    <h2 id="this-week-h">This week</h2>
    <p class="row-sub">Written {{ formatDate(latest.publishedAt) }}</p>
    <p class="tw-text">{{ isLong(latest) ? firstParagraph(latest) : latest.summary }}</p>
    <details v-if="isLong(latest)" class="tw-full">
      <summary>Read the full note</summary>
      <p v-if="restOf(latest)" class="tw-text">{{ restOf(latest) }}</p>
      <dl v-if="parts(latest).length" class="tw-parts">
        <template v-for="x in parts(latest)" :key="x.key">
          <dt>{{ x.label }}</dt>
          <dd>{{ x.text }}</dd>
        </template>
      </dl>
    </details>
    <details v-if="earlier.length" class="tw-earlier">
      <summary>Earlier notes ({{ earlier.length }})</summary>
      <ul class="tw-list">
        <li v-for="n in earlier" :key="n.id">
          <p class="row-sub">{{ formatDate(n.publishedAt) }}</p>
          <p class="tw-text">{{ n.summary }}</p>
          <dl v-if="parts(n).length" class="tw-parts">
            <template v-for="x in parts(n)" :key="x.key">
              <dt>{{ x.label }}</dt>
              <dd>{{ x.text }}</dd>
            </template>
          </dl>
        </li>
      </ul>
    </details>
  </section>
</template>

<style scoped>
.tw-text { margin: .25rem 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.tw-parts { display: grid; gap: .15rem; margin: .5rem 0 0; }
.tw-parts dt { font-weight: 600; margin-top: .5rem; }
.tw-parts dd { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.tw-earlier, .tw-full { margin-top: .75rem; }
.tw-earlier summary, .tw-full summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; }
.tw-list { list-style: none; margin: 0; padding: 0; }
.tw-list li { border-top: 1px solid var(--row-line); padding: .75rem 0; }
</style>
