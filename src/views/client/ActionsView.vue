<script setup lang="ts">
// Actions: what the owner has asked this client to do (send documents, pay an invoice, anything
// else). Sent from the admin portal. The client can mark a documents or other action Done.
import { computed, onMounted, ref } from 'vue';
import PortalIcon from '../../components/PortalIcon.vue';
import { site } from '../../config/site';
import { clientApi } from '../../lib/clientApi';
import { formatDate } from '../../lib/format';
import { usePolling } from '../../lib/usePolling';
import type { z } from 'zod';
import type { actionRecord } from '../../contract';

type Action = z.output<typeof actionRecord>;

const actions = ref<Action[] | null>(null);
const failed = ref(false);
const problem = ref('');
const busy = ref('');

async function load() {
  try {
    actions.value = (await clientApi.actions()).actions;
    failed.value = false;
  } catch {
    if (!actions.value) failed.value = true;
  }
}
usePolling(load);
onMounted(load);

const open = computed(() => (actions.value ?? []).filter((a) => a.status === 'open'));
const done = computed(() => (actions.value ?? []).filter((a) => a.status === 'done'));
const KIND = { documents: 'Send documents', invoice: 'Pay an invoice', other: 'Action' } as const;

async function markDone(a: Action) {
  busy.value = a.id;
  problem.value = '';
  try {
    await clientApi.completeAction(a.id);
    await load();
  } catch {
    problem.value = 'That did not save. Please try again.';
  } finally {
    busy.value = '';
  }
}
</script>

<template>
  <h1>Actions</h1>
  <p class="hint">What {{ site.ownerFirstName }} has asked you to do. Anything you send goes in <router-link :to="{ name: 'files' }">Files</router-link>.</p>
  <p v-if="failed" class="problem" role="alert">We could not load your actions just now. Please reload the page in a moment.</p>
  <p v-else-if="!actions" role="status">Loading…</p>
  <template v-else>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-if="!open.length && !done.length">Nothing has been asked of you yet.</p>
    <p v-else-if="!open.length"><PortalIcon name="check" /> Nothing needs you right now.</p>
    <ol v-if="open.length" class="task-list">
      <li v-for="a in open" :key="a.id" class="task">
        <div class="task-head">
          <h2>{{ a.title }}</h2>
          <span class="tag tag-waiting">To do</span>
        </div>
        <p class="hint">{{ KIND[a.kind] }}<template v-if="a.dueOn"> · suggested by {{ formatDate(a.dueOn) }}</template></p>
        <p v-if="a.note">{{ a.note }}</p>
        <p v-if="a.linkUrl">
          <a class="main-button" :href="a.linkUrl" target="_blank" rel="noopener noreferrer">Open the invoice<span class="sr-only"> (opens in a new tab)</span></a>
        </p>
        <p v-if="a.kind === 'documents'"><router-link class="button-link secondary" :to="{ name: 'files' }">Go to Files to upload</router-link></p>
        <p v-if="a.kind !== 'invoice'">
          <button type="button" class="secondary" :disabled="busy === a.id" @click="markDone(a)">
            {{ a.kind === 'documents' ? 'I have sent everything' : 'Mark as done' }}<span class="sr-only">: {{ a.title }}</span>
          </button>
        </p>
        <p v-else class="hint">{{ site.ownerFirstName }} marks this done once the payment arrives.</p>
      </li>
    </ol>
    <details v-if="done.length" class="step-group">
      <summary><h2>Done</h2><span class="group-count">{{ done.length }}</span></summary>
      <ol class="task-list">
        <li v-for="a in done" :key="a.id" class="task">
          <div class="task-head">
            <h3>{{ a.title }}</h3>
            <span class="tag tag-done">Done</span>
          </div>
          <p class="hint">{{ KIND[a.kind] }}<template v-if="a.closedAt"> · done {{ formatDate(a.closedAt) }}</template></p>
        </li>
      </ol>
    </details>
  </template>
</template>
