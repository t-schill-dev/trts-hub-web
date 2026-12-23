<script setup lang="ts">
import { PROBLEMS } from '../../copy/problems';
import ProblemNote from '../../components/ProblemNote.vue';
import { describe, type Problem } from '../../lib/problems';
import BaseButton from '../../ui/BaseButton.vue';
import { onMounted, ref } from 'vue';
import { clientApi } from '../../lib/clientApi';
import { useRouter } from 'vue-router';
import { useSession } from '../../stores/session';
import { useOverview } from '../../stores/overview';

const session = useSession();
const overview = useOverview();
const router = useRouter();

const remindersOn = ref<boolean | null>(null);
const remindersProblem = ref('');
const remindersHelp = ref(false);
onMounted(async () => {
  try {
    remindersOn.value = (await clientApi.reminders()).remindersOn;
  } catch {
    remindersOn.value = null; // the setting is optional on this page
  }
});
async function setReminders(on: boolean) {
  remindersProblem.value = '';
  try {
    remindersOn.value = (await clientApi.setReminders(on)).remindersOn;
  } catch (e) {
    const r = describe(e, PROBLEMS.saveFailed);
    remindersProblem.value = r.text;
    remindersHelp.value = r.help;
  }
}

async function signOut() {
  await session.signOut();
  overview.clear();
  router.push({ name: 'sign-in' });
}
</script>

<template>
  <h1>Your account</h1>
  <section class="panel">
    <dl class="facts-list">
      <dt>Name</dt>
      <dd>{{ session.me?.displayName || 'Not added yet' }}</dd>
      <dt>Email</dt>
      <dd>{{ session.me?.email }}</dd>
    </dl>
    <template v-if="remindersOn !== null">
      <h2>Reminders</h2>
      <label class="account-check">
        <input type="checkbox" :checked="remindersOn" @change="setReminders(($event.target as HTMLInputElement).checked)" />
        Send me a gentle email reminder before something of mine is due
      </label>
      <p class="hint" role="status">Reminders are {{ remindersOn ? 'on' : 'off' }}. You still get one email when something new happens.</p>
      <ProblemNote :text="remindersProblem" :help="remindersHelp" />
    </template>
    <p class="hint">You are signed out after 30 minutes without activity.</p>
    <BaseButton type="button" @click="signOut" icon="signout">Sign out</BaseButton>
  </section>
</template>

<style scoped>
.account-check { display: flex; gap: .6rem; align-items: center; min-height: 44px; }
.account-check input { width: 1.25rem; height: 1.25rem; flex: none; }
</style>
