<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import { api, ApiError, requestBody } from '../lib/api';
import {
  authenticatorEnrollResponse,
  authenticatorStatusResponse,
  verifyAuthenticatorRequest,
} from '../contract';
import { useSession } from '../stores/session';
import ClientList from '../components/ClientList.vue';

const session = useSession();

type Stage = 'loading' | 'start' | 'scan' | 'code' | 'done';
const stage = ref<Stage>(session.me?.needsSecondStep ? 'loading' : 'done');
const qrCode = ref('');
const secret = ref('');
const factorId = ref('');
const code = ref('');
const busy = ref(false);
const problem = ref('');
const codeInput = ref<HTMLInputElement | null>(null);

onMounted(async () => {
  if (!session.me?.needsSecondStep) return;
  try {
    const status = await api('/admin/mfa', {}, authenticatorStatusResponse);
    stage.value = status.enrolled ? 'code' : 'start';
  } catch {
    problem.value = 'We could not check your sign-in step just now. Please reload the page.';
  }
});

async function startSetup() {
  busy.value = true;
  problem.value = '';
  try {
    const e = await api('/admin/mfa/enroll', { method: 'POST', body: {} }, authenticatorEnrollResponse);
    factorId.value = e.factorId;
    qrCode.value = e.qrCode;
    secret.value = e.secret;
    stage.value = 'scan';
    await nextTick();
    codeInput.value?.focus();
  } catch (e) {
    problem.value =
      e instanceof ApiError && e.code === 'already_enrolled'
        ? 'An authenticator is already set up. Reload the page to enter your code.'
        : 'We could not start the setup just now. Please try again in a moment.';
  } finally {
    busy.value = false;
  }
}

async function checkCode() {
  problem.value = '';
  if (!/^\d{6}$/.test(code.value.trim())) {
    problem.value = 'Type the 6-digit code. Only the numbers, no spaces.';
    document.getElementById('mfa-code')?.focus();
    return;
  }
  busy.value = true;
  try {
    await api('/admin/mfa/verify', {
      method: 'POST',
      body: requestBody(verifyAuthenticatorRequest, { code: code.value, factorId: factorId.value || undefined }),
    });
    await session.load();
    stage.value = 'done';
  } catch {
    // The code stays in the box so it can be corrected.
    problem.value = 'That code did not work. Open your authenticator app and use the newest 6 digits.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div v-if="stage === 'done'" class="record">
    <ClientList />
  </div>
  <section v-else class="card narrow">
    <h1>Admin</h1>

    <p v-if="stage === 'loading' && !problem" role="status">Checking your sign-in step…</p>

    <div v-else-if="stage === 'start'">
      <p>
        Admin access needs a second step: a 6-digit code from an authenticator app on your phone. Set it
        up once, then use it every time you sign in.
      </p>
      <button type="button" :disabled="busy" @click="startSetup">Set up my authenticator</button>
    </div>

    <form v-else-if="stage === 'scan' || stage === 'code'" novalidate @submit.prevent="checkCode">
      <template v-if="stage === 'scan'">
        <p>Scan this picture with an authenticator app (for example Google Authenticator or 1Password).</p>
        <img :src="qrCode" alt="Authenticator setup QR code" width="200" height="200" />
        <p>
          Cannot scan it? Type this key into the app instead:
          <code>{{ secret }}</code>
        </p>
      </template>
      <p v-else>Enter the 6-digit code from your authenticator app.</p>
      <label for="mfa-code">6-digit code</label>
      <input
        id="mfa-code"
        ref="codeInput"
        v-model="code"
        inputmode="numeric"
        autocomplete="one-time-code"
        maxlength="6"
        pattern="[0-9]{6}"
        required
      />
      <button type="submit" :disabled="busy">Confirm</button>
    </form>

    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  </section>
</template>
