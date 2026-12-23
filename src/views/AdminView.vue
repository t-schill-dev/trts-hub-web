<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
import BaseInput from '../ui/BaseInput.vue';
import BaseButton from '../ui/BaseButton.vue';
import { nextTick, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { api, ApiError, requestBody } from '../lib/api';
import {
  useRecoveryCodeRequest,
  authenticatorEnrollResponse,
  authenticatorStatusResponse,
  verifyAuthenticatorRequest,
} from '../contract';
import { useSession } from '../stores/session';
const session = useSession();
const router = useRouter();

type Stage = 'loading' | 'start' | 'scan' | 'code' | 'recover' | 'recovered' | 'done';
const stage = ref<Stage>(session.me?.needsSecondStep ? 'loading' : 'done');
// Signed in: the staff home is the one Organizations list, so there is no second list here.
watch(stage, (s) => { if (s === 'done') router.replace({ name: 'organizations' }); }, { immediate: true });
const qrCode = ref('');
const secret = ref('');
const factorId = ref('');
const code = ref('');
const busy = ref(false);
const problem = ref('');
const codeInput = ref<HTMLInputElement | null>(null);
const recoveryCode = ref('');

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
    problem.value = PROBLEMS.typeThe6DigitCode;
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
    // Signing in lands on Today; the authenticator step only came first.
    await router?.push({ name: 'admin-today' });
  } catch {
    // The code stays in the box so it can be corrected.
    problem.value = 'That code did not work. Open your authenticator app and use the newest 6 digits.';
  } finally {
    busy.value = false;
  }
}

async function useRecovery() {
  problem.value = '';
  busy.value = true;
  try {
    await api('/admin/recovery/use', { method: 'POST', body: requestBody(useRecoveryCodeRequest, { code: recoveryCode.value }) });
    recoveryCode.value = '';
    stage.value = 'recovered';
    await session.load();
  } catch (e) {
    problem.value =
      e instanceof ApiError && e.code === 'locked'
        ? 'Too many tries. Recovery is locked for 15 minutes. Try again then.'
        : 'That recovery code did not work. Check it and try again. Each code works once.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div v-if="stage === 'done'" class="record">
    <p role="status">Opening Organizations…</p>
  </div>
  <section v-else class="card narrow">
    <h1>Admin</h1>

    <p v-if="stage === 'loading' && !problem" role="status">Checking your sign-in step…</p>

    <div v-else-if="stage === 'start'">
      <p>
        Admin access needs a second step: a 6-digit code from an authenticator app on your phone. Set it
        up once, then use it every time you sign in.
      </p>
      <BaseButton type="button" :disabled="busy" @click="startSetup" icon="plus">Set up authenticator</BaseButton>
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
      <BaseInput
        id="mfa-code"
        ref="codeInput"
        v-model="code"
        inputmode="numeric"
        autocomplete="one-time-code"
        maxlength="6"
        pattern="[0-9]{6}"
        required
      />
      <BaseButton type="submit" :disabled="busy" icon="check">Check code</BaseButton>
      <p v-if="stage === 'code'" class="hint">
        <BaseButton type="button" variant="link" @click="problem = ''; stage = 'recover'">I can't use my authenticator</BaseButton>
      </p>
    </form>

    <form v-else-if="stage === 'recover'" novalidate @submit.prevent="useRecovery">
      <p>
        Type one of your recovery codes. It works once. Your old authenticators are removed, and you set up a
        new one at your next sign-in.
      </p>
      <label for="recovery-code">Recovery code</label>
      <BaseInput id="recovery-code" v-model="recoveryCode" autocomplete="off" autocapitalize="characters" spellcheck="false"
        maxlength="20" placeholder="XXXXX-XXXXX" required />
      <BaseButton type="submit" :disabled="busy">Use recovery code</BaseButton>
      <p class="hint"><BaseButton type="button" variant="link" @click="problem = ''; stage = 'code'"icon="arrowLeft">Back</BaseButton></p>
    </form>

    <div v-else-if="stage === 'recovered'" role="status">
      <p>Done. Your old authenticators were removed and you were signed out everywhere.</p>
      <p>
        Sign in again with a new emailed code, then set up a new authenticator. After that, make a new set of
        recovery codes in Settings, Sign-in security.
      </p>
      <router-link :to="{ name: 'sign-in' }">Go to sign in</router-link>
    </div>

    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  </section>
</template>
