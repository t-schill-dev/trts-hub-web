<script setup lang="ts">
// Actions for one client, on the admin side: send something for the client to do, and close,
// reopen or cancel what was sent. Only the owner sends or changes; the assistant reads.
import { onMounted, ref } from 'vue';
import type { z } from 'zod';
import { ApiError } from '../lib/api';
import { adminApi } from '../lib/adminApi';
import { formatDate } from '../lib/format';
import type { actionRecord } from '../contract';

type Action = z.output<typeof actionRecord>;

const props = defineProps<{ organizationId: string; canSend: boolean }>();
const actions = ref<Action[] | null>(null);
const problem = ref('');
const note = ref('');
const busy = ref(false);
const kind = ref<'documents' | 'invoice' | 'other'>('documents');
const title = ref('');
const text = ref('');
const linkUrl = ref('');
const dueOn = ref('');

const KIND = { documents: 'Send documents', invoice: 'Pay an invoice', other: 'Other' } as const;
const PRESET: Record<string, string> = { documents: 'Send your course documents', invoice: 'Pay the deposit invoice', other: '' };

async function load() {
  try {
    actions.value = (await adminApi.actions(props.organizationId)).actions;
  } catch {
    problem.value = 'The actions did not load. Please refresh the page.';
  }
}
onMounted(load);

function pickKind() {
  if (!title.value || Object.values(PRESET).includes(title.value)) title.value = PRESET[kind.value] ?? '';
}
pickKind();

async function send() {
  busy.value = true;
  problem.value = '';
  note.value = '';
  try {
    await adminApi.sendAction(props.organizationId, {
      kind: kind.value,
      title: title.value,
      note: text.value,
      ...(linkUrl.value.trim() ? { linkUrl: linkUrl.value.trim() } : {}),
      ...(dueOn.value ? { dueOn: dueOn.value } : {}),
    });
    note.value = 'Action sent. The client sees it on their Actions page.';
    title.value = PRESET[kind.value] ?? '';
    text.value = '';
    linkUrl.value = '';
    dueOn.value = '';
    await load();
  } catch (e) {
    problem.value = e instanceof ApiError && e.code === 'invalid_input' ? 'Check the title, and use a link that starts with https://.' : 'That was not sent. Please try again.';
  } finally {
    busy.value = false;
  }
}

async function setStatus(a: Action, status: 'open' | 'done' | 'cancelled') {
  busy.value = true;
  problem.value = '';
  try {
    await adminApi.setActionStatus(a.id, status);
    await load();
  } catch {
    problem.value = 'That did not save. Please try again.';
  } finally {
    busy.value = false;
  }
}
const STATUS = { open: 'Open', done: 'Done', cancelled: 'Cancelled' } as const;
</script>

<template>
  <div class="actions-panel">
    <form v-if="canSend" class="stack" novalidate @submit.prevent="send">
      <label class="field">What to ask for
        <select v-model="kind" :disabled="busy" @change="pickKind">
          <option value="documents">Send documents (they upload in Files)</option>
          <option value="invoice">Pay an invoice (you mark it done)</option>
          <option value="other">Something else</option>
        </select>
      </label>
      <label class="field">Title
        <input v-model="title" maxlength="200" :disabled="busy" />
      </label>
      <label class="field">Note for the client (optional)
        <textarea v-model="text" maxlength="2000" rows="3" :disabled="busy" />
      </label>
      <label v-if="kind === 'invoice'" class="field">Invoice link (https://)
        <input v-model="linkUrl" type="url" maxlength="500" :disabled="busy" />
      </label>
      <label class="field">Suggested date (optional)
        <input v-model="dueOn" type="date" :disabled="busy" />
      </label>
      <p><button type="submit" :disabled="busy || !title.trim()">Send action</button></p>
    </form>
    <p v-if="note" class="ok" role="status">{{ note }}</p>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>

    <p v-if="actions && !actions.length" class="hint">No actions sent yet.</p>
    <ul v-else-if="actions" class="plain-list action-list">
      <li v-for="a in actions" :key="a.id">
        <span class="file-name">{{ a.title }}</span>
        <span class="tag" :class="a.status === 'open' ? 'tag-waiting' : a.status === 'done' ? 'tag-done' : 'tag-later'">{{ STATUS[a.status] }}</span>
        <span class="hint">{{ KIND[a.kind] }}<template v-if="a.dueOn"> · suggested by {{ formatDate(a.dueOn) }}</template><template v-if="a.closedBy"> · closed by {{ a.closedBy === 'client' ? 'the client' : 'you' }}</template></span>
        <span v-if="canSend" class="file-actions">
          <button v-if="a.status === 'open'" type="button" class="secondary" :disabled="busy" @click="setStatus(a, 'done')">Mark done<span class="sr-only">: {{ a.title }}</span></button>
          <button v-if="a.status === 'open'" type="button" class="link" :disabled="busy" @click="setStatus(a, 'cancelled')">Cancel<span class="sr-only">: {{ a.title }}</span></button>
          <button v-else type="button" class="secondary" :disabled="busy" @click="setStatus(a, 'open')">Reopen<span class="sr-only">: {{ a.title }}</span></button>
        </span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.action-list li { display: flex; flex-wrap: wrap; align-items: center; gap: .25rem .75rem; padding: .65rem 0; border-bottom: 1px solid var(--row-line); }
.action-list .file-actions { margin-left: auto; display: flex; gap: .75rem; }
</style>
