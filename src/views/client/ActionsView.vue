<script setup lang="ts">
import ProblemNote from '../../components/ProblemNote.vue';
import { describe, type Problem } from '../../lib/problems';
import BaseButton from '../../ui/BaseButton.vue';
// Actions: what the owner has asked this client to do (send documents, pay an invoice, anything
// else). Sent from the admin portal. The client can mark a documents or other action Done.
import { computed, onMounted, ref } from 'vue';
import PortalIcon from '../../components/PortalIcon.vue';
import { site } from '../../config/site';
import { clientApi } from '../../lib/clientApi';
import { formatCalendarDate, formatDate } from '../../lib/format';
import { usePolling } from '../../lib/usePolling';
import { useActionCount } from '../../stores/actionCount';
import type { z } from 'zod';
import type { actionRecord } from '../../contract';

type Action = z.output<typeof actionRecord>;

const actions = ref<Action[] | null>(null);
const failed = ref(false);
const failNote = ref<Problem>({ text: '', help: false });
const helpNote = ref(false);
const problem = ref('');
const busy = ref('');
const count = useActionCount();

async function load() {
  try {
    actions.value = (await clientApi.actions()).actions;
    count.open = (actions.value ?? []).filter((a) => a.status === 'open').length;
    failed.value = false;
  } catch (e) {
    if (!actions.value) {
      failed.value = true;
      failNote.value = describe(e, 'We could not load your actions just now. Please reload the page in a moment.');
    }
  }
}
usePolling(load);
onMounted(load);

const open = computed(() => (actions.value ?? []).filter((a) => a.status === 'open'));
const done = computed(() => (actions.value ?? []).filter((a) => a.status === 'done'));
const KIND = { documents: 'Send documents', invoice: 'Pay an invoice', other: 'Action' } as const;

/** An action sent from an onboarding step closes with that step, except a documents request, which the client closes. */
function clientCanClose(a: Action) {
  return a.kind !== 'invoice' && (!a.stepId || a.kind === 'documents');
}

function linkLabel(a: Action) {
  return a.kind === 'invoice' ? 'Open the invoice' : 'Open the agreement';
}

async function markDone(a: Action) {
  busy.value = a.id;
  problem.value = '';
  try {
    await clientApi.completeAction(a.id);
    await load();
  } catch (e) {
    const r = describe(e, 'That did not save. Please try again.');
    problem.value = r.text;
    helpNote.value = r.help;
  } finally {
    busy.value = '';
  }
}
</script>

<template>
  <h1>Actions</h1>
  <p class="hint">What {{ site.ownerFirstName }} has asked you to do. Anything you send goes in <router-link :to="{ name: 'files' }">Files</router-link>.</p>
  <ProblemNote v-if="failed" :text="failNote.text" :help="failNote.help" />
  <p v-else-if="!actions" role="status">Loading…</p>
  <template v-else>
    <ProblemNote :text="problem" :help="helpNote" />
    <p v-if="!open.length && !done.length">Nothing has been asked of you yet.</p>
    <p v-else-if="!open.length"><PortalIcon name="check" /> Nothing needs you right now.</p>
    <section v-if="open.length" class="file-folder" aria-labelledby="actions-open">
      <h3 id="actions-open">To do</h3>
      <div class="table-wrap">
        <table class="stack-table files-table">
          <thead><tr><th>Action</th><th>What to do</th><th>Sent</th><th>Suggested by</th><th><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>
            <tr v-for="a in open" :key="a.id">
              <td data-label="Action"><strong class="file-name">{{ a.title }}</strong><span v-if="a.note" class="hint block-note">{{ a.note }}</span></td>
              <td data-label="What to do">{{ KIND[a.kind] }}</td>
              <td data-label="Sent">{{ a.createdAt ? formatDate(a.createdAt) : '' }}</td>
              <td data-label="Suggested by">{{ a.dueOn ? formatCalendarDate(a.dueOn) : 'No date' }}</td>
              <td data-label="Actions" class="file-actions">
                <a v-if="a.linkUrl" class="button-link" :href="a.linkUrl" target="_blank" rel="noopener noreferrer"><PortalIcon name="external" />{{ linkLabel(a) }}<span class="sr-only"> (opens in a new tab)</span></a>
                <router-link v-if="a.kind === 'documents'" class="button-link secondary" :to="{ name: 'files' }"><PortalIcon name="folder" />Go to Files</router-link>
                <router-link v-else-if="a.kind === 'invoice' && !a.linkUrl" class="button-link" :to="{ name: 'files' }" title="Open the Files page to download your invoice"><PortalIcon name="download" />Download invoice</router-link>
                <BaseButton v-if="clientCanClose(a)" type="button" variant="secondary" :disabled="busy === a.id" @click="markDone(a)" icon="check">
                  {{ a.kind === 'documents' ? 'I have sent everything' : 'Mark as done' }}<span class="sr-only">: {{ a.title }}</span>
                </BaseButton>
                
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    <section v-if="done.length" class="file-folder" aria-labelledby="actions-done">
      <h3 id="actions-done">Done</h3>
      <div class="table-wrap">
        <table class="stack-table files-table">
          <thead><tr><th>Action</th><th>What to do</th><th>Sent</th><th>Done</th></tr></thead>
          <tbody>
            <tr v-for="a in done" :key="a.id">
              <td data-label="Action"><strong class="file-name">{{ a.title }}</strong></td>
              <td data-label="What to do">{{ KIND[a.kind] }}</td>
              <td data-label="Sent">{{ a.createdAt ? formatDate(a.createdAt) : '' }}</td>
              <td data-label="Done">{{ a.closedAt ? formatDate(a.closedAt) : '' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </template>
</template>
