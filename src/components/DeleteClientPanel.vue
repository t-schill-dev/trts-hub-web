<script setup lang="ts">
import BaseInput from '../ui/BaseInput.vue';
import BaseButton from '../ui/BaseButton.vue';
// Delete a client or contact for good. Shows what goes, asks for the name typed
// again, then the authenticator code. The owner only; archive is the gentler option.
import { ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import AuthenticatorConfirm from './AuthenticatorConfirm.vue';

const props = defineProps<{ organizationId: string; name: string }>();
const emit = defineEmits<{ deleted: [] }>();

type Summary = Awaited<ReturnType<typeof adminApi.deleteSummary>>;
const open = ref(false);
const summary = ref<Summary | null>(null);
const typed = ref('');
const busy = ref(false);
const problem = ref('');

async function start() {
  problem.value = '';
  typed.value = '';
  try {
    summary.value = await adminApi.deleteSummary(props.organizationId);
    open.value = true;
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load what would be deleted. Please try again.';
  }
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
// Ignore case, extra spaces and curly versus straight quotes, so a name that looks the same always matches.
const norm = (v: string) => v.normalize('NFC').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
const nameMatches = () => norm(typed.value) !== '' && norm(typed.value) === norm(props.name);

async function confirm(code: string) {
  busy.value = true;
  problem.value = '';
  try {
    await adminApi.deleteClient(props.organizationId, typed.value.trim(), code);
    emit('deleted');
  } catch (e) {
    const reason = e instanceof ApiError ? e.code : 'unknown';
    problem.value = reason === 'authenticator_code_wrong' || reason === 'invalid_input' ? explain('authenticator_code_wrong') : explain(reason);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="delete-client">
    <BaseButton v-if="!open" type="button" variant="danger" @click="start" icon="trash">Delete for good…</BaseButton>
    <p v-if="problem && !open" class="problem" role="alert">{{ problem }}</p>
    <div v-if="open && summary" class="confirm" role="group" aria-label="Delete for good">
      <p><strong>Delete {{ summary.name }} for good?</strong> This cannot be undone. Archive instead if you may want them back.</p>
      <p>This removes:</p>
      <ul>
        <li>{{ plural(summary.people, 'person', 'people') }} with portal access (signed out right away)</li>
        <li>{{ plural(summary.projects, 'project') }}<template v-if="summary.openProjects"> ({{ summary.openProjects }} still open)</template></li>
        <li>{{ plural(summary.files, 'file') }}, also from storage</li>
        <li>{{ plural(summary.deals, 'deal') }} and {{ plural(summary.contacts, 'contact person', 'contact people') }}</li>
        <li>All notes, comments, tasks and history for this client</li>
      </ul>
      <p class="hint">One line stays in the activity log saying a client was deleted, with no details.</p>
      <label for="delete-name">Type the name to confirm: <strong>{{ name }}</strong></label>
      <BaseInput id="delete-name" v-model="typed" autocomplete="off" />
      <AuthenticatorConfirm v-if="nameMatches()" action="The name matches. Enter your authenticator code, then choose Delete for good." submit-label="Delete for good" submit-variant="danger"
        :busy="busy" :problem="problem" @confirm="confirm" @cancel="open = false" />
      <div v-else class="row-actions">
        <p class="hint" role="status">The delete button shows up here once the name matches.</p>
        <BaseButton type="button" variant="secondary" @click="open = false" icon="close">Cancel</BaseButton>
      </div>
    </div>
  </div>
</template>
