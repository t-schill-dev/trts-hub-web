<script setup lang="ts">
import BaseInput from '../../ui/BaseInput.vue';
import BaseButton from '../../ui/BaseButton.vue';
// Security tab: the admin's authenticators. Add another one (a new QR code each
// time, shown once), name it, and remove an old one. The last one cannot be
// removed, so nobody can lock themselves out by accident. The API needs the
// full admin gate (emailed code plus authenticator) for every change here.
import { nextTick, onMounted, ref } from 'vue';
import { api, ApiError, requestBody } from '../../lib/api';
import { formatDate } from '../../lib/format';
import {
  recoveryCodesResponse,
  recoveryStatusResponse,
  addAuthenticatorRequest,
  authenticatorEnrollResponse,
  authenticatorListResponse,
  confirmAuthenticatorRequest,
  okResponse,
} from '../../contract';

type Item = { id: string; name: string; confirmed: boolean; createdAt: string; lastUsedAt: string | null };

const items = ref<Item[]>([]);
const loading = ref(true);
const problem = ref('');
const notice = ref('');
const busy = ref(false);
const print = () => globalThis.print();

const stage = ref<'list' | 'name' | 'scan'>('list');
const name = ref('');
const qrCode = ref('');
const secret = ref('');
const factorId = ref('');
const code = ref('');
const confirmRemove = ref('');
const nameInput = ref<HTMLInputElement | null>(null);
const codeInput = ref<HTMLInputElement | null>(null);

// Changing sign-in security needs a code from this session, even on a browser that skipped the authenticator
// (it is remembered for 24 hours). The API answers second_step_required, and we ask for the code right here.
const needCode = ref(false);
const stepCode = ref('');
const stepProblem = ref('');
async function confirmStep() {
  stepProblem.value = '';
  if (!/^\d{6}$/.test(stepCode.value.trim())) {
    stepProblem.value = 'Type the 6-digit code. Only the numbers, no spaces.';
    return;
  }
  busy.value = true;
  try {
    await api('/admin/mfa/verify', { method: 'POST', body: { code: stepCode.value.trim() } }, okResponse);
    needCode.value = false;
    stepCode.value = '';
    loading.value = true;
    await Promise.all([load(), loadRecovery()]);
  } catch {
    stepProblem.value = 'That code did not work. Use the newest 6 digits from your app.';
  } finally {
    busy.value = false;
  }
}
const stepNeeded = (e: unknown) => e instanceof ApiError && e.code === 'second_step_required';

async function load() {
  try {
    items.value = (await api('/admin/security/authenticators', {}, authenticatorListResponse)).authenticators;
  } catch (e) {
    if (stepNeeded(e)) needCode.value = true;
    else problem.value = 'We could not load your authenticators just now. Please reload the page.';
  } finally {
    loading.value = false;
  }
}

const recovery = ref<{ remaining: number; createdAt: string | null } | null>(null);
const newCodes = ref<string[]>([]);
const confirmReplace = ref(false);
async function loadRecovery() {
  try {
    recovery.value = await api('/admin/security/recovery-codes', {}, recoveryStatusResponse);
  } catch (e) {
    if (stepNeeded(e)) needCode.value = true;
    else problem.value = 'We could not load your recovery codes just now. Please reload the page.';
  }
}
async function makeCodes() {
  problem.value = '';
  busy.value = true;
  try {
    newCodes.value = (await api('/admin/security/recovery-codes', { method: 'POST', body: {} }, recoveryCodesResponse)).codes;
    confirmReplace.value = false;
    await loadRecovery();
  } catch {
    problem.value = 'We could not make new codes just now. Your old codes still work. Please try again.';
  } finally {
    busy.value = false;
  }
}
onMounted(() => {
  load();
  loadRecovery();
});

async function startAdd() {
  problem.value = '';
  notice.value = '';
  stage.value = 'name';
  await nextTick();
  nameInput.value?.focus();
}

async function createFactor() {
  problem.value = '';
  busy.value = true;
  try {
    const e = await api(
      '/admin/security/authenticators',
      { method: 'POST', body: requestBody(addAuthenticatorRequest, { name: name.value }) },
      authenticatorEnrollResponse,
    );
    factorId.value = e.factorId;
    qrCode.value = e.qrCode;
    secret.value = e.secret;
    stage.value = 'scan';
    await nextTick();
    codeInput.value?.focus();
  } catch (e) {
    problem.value =
      e instanceof ApiError && e.code === 'name_taken'
        ? 'You already have an authenticator with that name. Pick another name.'
        : e instanceof ApiError && e.code === 'invalid_input'
          ? 'Give it a short name, for example "Passwords app".'
          : 'We could not start that just now. Please try again in a moment.';
  } finally {
    busy.value = false;
  }
}

async function confirmFactor() {
  problem.value = '';
  if (!/^\d{6}$/.test(code.value.trim())) {
    problem.value = 'Type the 6-digit code. Only the numbers, no spaces.';
    codeInput.value?.focus();
    return;
  }
  busy.value = true;
  try {
    await api('/admin/security/authenticators/confirm', {
      method: 'POST',
      body: requestBody(confirmAuthenticatorRequest, { factorId: factorId.value, code: code.value.trim() }),
    });
    notice.value = `"${name.value}" is added. Sign in with it once to check it works, then you can remove the old one.`;
    stage.value = 'list';
    name.value = code.value = qrCode.value = secret.value = factorId.value = '';
    await load();
  } catch {
    problem.value = 'That code did not work. Open the app you just added and use the newest 6 digits.';
  } finally {
    busy.value = false;
  }
}

function cancelAdd() {
  stage.value = 'list';
  name.value = code.value = qrCode.value = secret.value = factorId.value = '';
  problem.value = '';
}

async function remove(id: string) {
  problem.value = '';
  busy.value = true;
  try {
    await api(`/admin/security/authenticators/${encodeURIComponent(id)}`, { method: 'DELETE' });
    notice.value = 'Authenticator removed.';
    confirmRemove.value = '';
    await load();
  } catch (e) {
    problem.value =
      e instanceof ApiError && e.code === 'last_authenticator'
        ? 'This is your only authenticator, so it cannot be removed. Add another one first.'
        : 'We could not remove it just now. Please try again in a moment.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="record">
    <header class="page-head">
      <h2>Sign-in security</h2>
    </header>

    <section v-if="needCode" class="panel" aria-labelledby="sec-step">
      <h2 id="sec-step">Confirm your authenticator</h2>
      <p class="hint">You skipped the authenticator at sign-in (it is asked once a day). To change sign-in security, type the current 6 digits from your app.</p>
      <form novalidate @submit.prevent="confirmStep">
        <label for="step-code">6-digit code</label>
        <BaseInput id="step-code" v-model="stepCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" :disabled="busy" />
        <p v-if="stepProblem" class="problem" role="alert">{{ stepProblem }}</p>
        <div class="form-actions"><BaseButton type="submit" :disabled="busy" icon="check">Check code</BaseButton></div>
      </form>
    </section>

    <section v-if="!needCode" class="panel" aria-labelledby="sec-list">
      <h2 id="sec-list">Your authenticators</h2>
      <p class="hint hint-key">Admin sign-in needs a 6-digit code from an authenticator. Any one of these works.</p>
      <p><strong>Keep at least two, so losing a phone never locks you out.</strong></p>
      <p v-if="loading" role="status">Loading…</p>
      <ul v-else class="settings-list">
        <li v-for="a in items" :key="a.id">
          <strong>{{ a.name }}</strong>
          <p class="hint hint-key">
            Added {{ a.createdAt ? formatDate(a.createdAt) : '' }}<template v-if="a.lastUsedAt">, last used {{ formatDate(a.lastUsedAt) }}</template>
          </p>
          <div v-if="confirmRemove === a.id" class="row-actions">
            <p>Remove "{{ a.name }}"? You will not be able to sign in with it any more.</p>
            <BaseButton type="button" :disabled="busy" @click="remove(a.id)" icon="trash">Yes, remove it</BaseButton>
            <BaseButton type="button" variant="secondary" @click="confirmRemove = ''">Keep it</BaseButton>
          </div>
          <BaseButton v-else type="button" variant="secondary" :disabled="busy || items.length < 2"
            :aria-describedby="items.length < 2 ? 'sec-last' : undefined" @click="confirmRemove = a.id" icon="trash">
            Remove {{ a.name }}
          </BaseButton>
        </li>
      </ul>
      <p v-if="!loading && items.length === 1" id="sec-last" class="hint hint-key">
        This is your only authenticator, so it cannot be removed. Add another one first.
      </p>
      <p v-if="notice" role="status">{{ notice }}</p>
    </section>

    <section v-if="!needCode" class="panel" aria-labelledby="sec-add">
      <h2 id="sec-add">Add authenticator</h2>
      <div v-if="stage === 'list'">
        <p class="hint hint-key">
          Use this to move to a passwords app (such as Apple Passwords, 1Password or Bitwarden) or to add a
          spare phone. The picture is shown once, so scan it right away.
        </p>
        <BaseButton type="button" @click="startAdd" icon="plus">Add authenticator</BaseButton>
      </div>
      <form v-else-if="stage === 'name'" novalidate @submit.prevent="createFactor">
        <label for="sec-name">Name (so you can tell them apart)</label>
        <BaseInput id="sec-name" ref="nameInput" v-model="name" maxlength="40" placeholder="Passwords app" required />
        <div class="row-actions">
          <BaseButton type="submit" :disabled="busy" icon="arrowRight">Continue</BaseButton>
          <BaseButton type="button" variant="secondary" @click="cancelAdd" icon="close">Cancel</BaseButton>
        </div>
      </form>
      <form v-else novalidate @submit.prevent="confirmFactor">
        <p>Scan this picture with the app you want to add. It is shown once.</p>
        <img :src="qrCode" alt="Authenticator setup QR code" width="200" height="200" />
        <p>
          Cannot scan it? Type this key into the app instead:
          <code>{{ secret }}</code>
        </p>
        <label for="sec-code">6-digit code from the new app</label>
        <BaseInput id="sec-code" ref="codeInput" v-model="code" inputmode="numeric" autocomplete="one-time-code"
          maxlength="6" pattern="[0-9]{6}" required />
        <div class="row-actions">
          <BaseButton type="submit" :disabled="busy" icon="check">Confirm new app</BaseButton>
          <BaseButton type="button" variant="secondary" @click="cancelAdd" icon="close">Cancel</BaseButton>
        </div>
      </form>
    </section>

    <section v-if="!needCode" class="panel" aria-labelledby="sec-recovery">
      <h2 id="sec-recovery">Recovery codes</h2>
      <p class="hint hint-key">
        Use one only if every authenticator is lost. After your emailed code, a recovery code removes your old
        authenticators so you can set up a new one. Each code works once. Keep them offline (printed, or in a
        password manager), not in the email account that gets your sign-in code.
      </p>
      <p v-if="recovery" role="status">
        <template v-if="recovery.remaining > 0">You have {{ recovery.remaining }} unused recovery codes<template v-if="recovery.createdAt"> (made {{ formatDate(recovery.createdAt) }})</template>.</template>
        <template v-else><strong>You have no recovery codes.</strong> Make a set now.</template>
      </p>
      <div v-if="newCodes.length" class="card" aria-labelledby="sec-new-codes">
        <h3 id="sec-new-codes">Your new codes</h3>
        <p>These are shown once. Save them now. The old set no longer works.</p>
        <ul class="plain-list codes"><li v-for="c in newCodes" :key="c"><code>{{ c }}</code></li></ul>
        <div class="row-actions">
          <BaseButton type="button" variant="secondary" @click="print" icon="printer">Print</BaseButton>
          <BaseButton type="button" @click="newCodes = []" icon="check">I have saved them</BaseButton>
        </div>
      </div>
      <div v-else-if="confirmReplace" class="row-actions">
        <p>Make a new set? The old codes stop working.</p>
        <BaseButton type="button" :disabled="busy" @click="makeCodes" icon="check">Yes, make new codes</BaseButton>
        <BaseButton type="button" variant="secondary" @click="confirmReplace = false" icon="close">Cancel</BaseButton>
      </div>
      <BaseButton v-else type="button" :disabled="busy || !recovery"
        @click="recovery && recovery.remaining > 0 ? (confirmReplace = true) : makeCodes()">
        {{ recovery && recovery.remaining > 0 ? 'New codes' : 'Get codes' }}
      </BaseButton>
    </section>

    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  </div>
</template>

<style scoped>
.codes { list-style: none; padding-left: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr)); gap: .5rem; }
.codes code { font-size: 1.125rem; letter-spacing: .05em; }
@media print { .row-actions { display: none; } }
</style>
