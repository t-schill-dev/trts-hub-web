<script setup lang="ts">
// The "do not contact" mark. When it is on, no automation ever emails this contact. Everyone on staff sees it;
// only the owner changes it. It is shown in words, never by colour alone.
import { onMounted, ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import { useSession } from '../stores/session';

const props = defineProps<{ organizationId: string }>();
const session = useSession();
const on = ref<boolean | null>(null);
const problem = ref('');
const busy = ref(false);

onMounted(() => adminApi.doNotContact(props.organizationId).then((r) => (on.value = r.doNotContact)).catch(() => (on.value = null)));

async function set(value: boolean) {
  busy.value = true;
  problem.value = '';
  try {
    on.value = (await adminApi.setDoNotContact(props.organizationId, value)).doNotContact;
  } catch (e) {
    problem.value = explain(e instanceof ApiError ? e.code : 'unknown');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <details v-if="on !== null" class="card fold dnc-card">
    <summary><h2 id="dnc-heading">Automatic emails</h2><span class="hint">{{ on ? 'Do not contact' : 'Emails allowed' }}</span></summary>
    <p>
      <span class="tag" :class="on ? 'tag-overdue' : 'tag-done'">{{ on ? 'Do not contact' : 'Emails allowed' }}</span>
      {{ on ? 'No automation will email this contact.' : 'Automations may email this contact, if a rule you switched on applies.' }}
    </p>
    <label v-if="session.isOwner" class="dnc-check" for="dnc-box">
      <input id="dnc-box" type="checkbox" :checked="on" :disabled="busy" @change="set(($event.target as HTMLInputElement).checked)" />
      Mark as do not contact (for example, they asked to stop)
    </label>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  </details>
</template>

<style scoped>
.dnc-check { display: flex; align-items: center; gap: .6rem; min-height: 44px; font-weight: 400; }
.dnc-check input { width: 1.25rem; height: 1.25rem; flex: none; }
</style>
