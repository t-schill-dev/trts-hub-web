<script setup lang="ts">
import { PROBLEMS } from '../../copy/problems';
import PortalIcon from '../../components/PortalIcon.vue';
import BaseInput from '../../ui/BaseInput.vue';
import BaseButton from '../../ui/BaseButton.vue';
import { useFormCheck } from '../../lib/formCheck';
// Settings, Team and roles: who has staff access. The owner can add the
// assistant (by email) and remove their access; both ask for the
// authenticator code again. The assistant sees the list, read only.
import { onMounted, ref } from 'vue';
import AuthenticatorConfirm from '../../components/AuthenticatorConfirm.vue';
import { adminApi, explain, formatDateTime } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { StaffMember } from '../../contract';
import { useSession } from '../../stores/session';
import '../../preview/preview.css';

/** Validate on submit: buttons stay enabled and say what is missing. */
const check = useFormCheck();
const ROLE_LABEL = { owner: 'Owner, full access', assistant: 'Assistant, read only (can send team messages)' } as const;

const session = useSession();
const staff = ref<StaffMember[]>([]);
const loading = ref(true);
const problem = ref('');
const notice = ref('');
const busy = ref(false);
const newEmail = ref('');
const pending = ref<{ label: string; run: (code: string) => Promise<string> } | null>(null);
const confirmProblem = ref('');

async function load() {
  try {
    staff.value = (await adminApi.staffList()).staff;
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load the team. Please reload.';
  } finally {
    loading.value = false;
  }
}
onMounted(load);

function askAdd() {
  const email = newEmail.value.trim();
  if (!email) return;
  confirmProblem.value = '';
  pending.value = {
    label: `Add ${email} as your assistant`,
    run: async (code) => {
      await adminApi.staffAddAssistant(email, code);
      newEmail.value = '';
      return `${email} can now sign in with an email code. They set up an authenticator app the first time.`;
    },
  };
}
function askRemove(s: StaffMember) {
  confirmProblem.value = '';
  pending.value = {
    label: `Remove access for ${s.email}`,
    run: async (code) => {
      const r = await adminApi.staffRemove(s.id, code);
      return r.signedOut ? `${s.email} no longer has access and was signed out.` : `${s.email} no longer has access.`;
    },
  };
}
async function confirm(code: string) {
  if (!pending.value) return;
  busy.value = true;
  confirmProblem.value = '';
  try {
    notice.value = await pending.value.run(code);
    pending.value = null;
    await load();
  } catch (e) {
    confirmProblem.value = e instanceof ApiError ? explain(e.code, e.field) : explain('unknown');
  } finally {
    busy.value = false;
  }
}
const status = (s: StaffMember) =>
  !s.active ? 'Access removed' : s.lastSignInAt ? `Last signed in ${formatDateTime(s.lastSignInAt)}` : s.hasSignedIn ? 'Signed in before' : 'Not signed in yet';
</script>

<template>
  <div class="record">
    <div class="page-head">
      <div>
        <h2>Team and roles</h2>
        <p class="lead-line">Who can open the staff side of the portal. Clients never appear here.</p>
      </div>
    </div>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-if="notice" class="ok" role="status">{{ notice }}</p>
    <p v-if="loading" role="status">Loading…</p>

    <section v-else class="panel" aria-labelledby="team-heading">
      <h2 id="team-heading">Team</h2>
      <div class="data-wrap">
        <table class="data-table">
          <caption class="sr-only">People on the team</caption>
          <thead><tr><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>
            <tr v-for="s in staff" :key="s.id">
              <th scope="row"><strong>{{ s.email }}<template v-if="s.you"> (you)</template></strong></th>
              <td>{{ ROLE_LABEL[s.role] }}</td>
              <td>{{ status(s) }}</td>
              <td class="shrink">
                <BaseButton v-if="session.isOwner && s.role === 'assistant' && s.active" type="button" variant="secondary"
                  :disabled="busy" @click="askRemove(s)" icon="trash">Remove access<span class="sr-only"> for {{ s.email }}</span></BaseButton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="hint hint-key">Everyone on the team signs in with an email code and an authenticator app.</p>
    </section>

    <AuthenticatorConfirm v-if="pending" :action="pending.label" :busy="busy" :problem="confirmProblem"
      @confirm="confirm" @cancel="pending = null" />

    <section v-if="session.isOwner && !loading" class="panel" aria-labelledby="add-heading">
      <h2 id="add-heading">Add your assistant</h2>
      <p class="hint hint-key">They can see everything you see, except your private notes, and change nothing except team messages. Get a confidentiality agreement signed before you add them.</p>
      <form novalidate @submit.prevent="check.need('assistant', newEmail.trim().includes('@'), PROBLEMS.typeTheirEmailAddress, 'assistant-email') && askAdd()">
        <label for="assistant-email">Their email</label>
        <BaseInput id="assistant-email" v-model="newEmail" type="email" autocomplete="off" maxlength="254" />
        <BaseButton type="submit" :disabled="busy" icon="plus">Add assistant</BaseButton>
        <p v-if="check.missingFor('assistant')" class="problem" role="alert">{{ check.missingFor('assistant') }}</p>
      </form>
    </section>
  </div>
</template>
