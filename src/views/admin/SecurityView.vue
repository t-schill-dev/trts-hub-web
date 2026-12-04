<script setup lang="ts">
// Security tab: the admin's authenticators. Add another one (a new QR code each
// time, shown once), name it, and remove an old one. The last one cannot be
// removed, so nobody can lock themselves out by accident. The API needs the
// full admin gate (emailed code plus authenticator) for every change here.
import { nextTick, onMounted, ref } from 'vue';
import { api, ApiError, requestBody } from '../../lib/api';
import { formatDate } from '../../lib/format';
import {
  addAuthenticatorRequest,
  authenticatorEnrollResponse,
  authenticatorListResponse,
  confirmAuthenticatorRequest,
} from '../../contract';

type Item = { id: string; name: string; confirmed: boolean; createdAt: string; lastUsedAt: string | null };

const items = ref<Item[]>([]);
const loading = ref(true);
const problem = ref('');
const notice = ref('');
const busy = ref(false);

const stage = ref<'list' | 'name' | 'scan'>('list');
const name = ref('');
const qrCode = ref('');
const secret = ref('');
const factorId = ref('');
const code = ref('');
const confirmRemove = ref('');
const nameInput = ref<HTMLInputElement | null>(null);
const codeInput = ref<HTMLInputElement | null>(null);

async function load() {
  try {
    items.value = (await api('/admin/security/authenticators', {}, authenticatorListResponse)).authenticators;
  } catch {
    problem.value = 'We could not load your authenticators just now. Please reload the page.';
  } finally {
    loading.value = false;
  }
}
onMounted(load);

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
      <h1>Sign-in security</h1>
    </header>

    <section class="panel" aria-labelledby="sec-list">
      <h2 id="sec-list">Your authenticators</h2>
      <p class="hint">
        Admin sign-in needs a 6-digit code from an authenticator. Any one of these works. Keep at least two,
        so losing a phone never locks you out.
      </p>
      <p v-if="loading" role="status">Loading…</p>
      <ul v-else class="settings-list">
        <li v-for="a in items" :key="a.id">
          <strong>{{ a.name }}</strong>
          <p class="hint">
            Added {{ a.createdAt ? formatDate(a.createdAt) : '' }}<template v-if="a.lastUsedAt">, last used {{ formatDate(a.lastUsedAt) }}</template>
          </p>
          <div v-if="confirmRemove === a.id" class="row-actions">
            <p>Remove "{{ a.name }}"? You will not be able to sign in with it any more.</p>
            <button type="button" :disabled="busy" @click="remove(a.id)">Yes, remove it</button>
            <button type="button" class="secondary" @click="confirmRemove = ''">Keep it</button>
          </div>
          <button v-else type="button" class="secondary" :disabled="busy || items.length < 2"
            :aria-describedby="items.length < 2 ? 'sec-last' : undefined" @click="confirmRemove = a.id">
            Remove
          </button>
        </li>
      </ul>
      <p v-if="!loading && items.length === 1" id="sec-last" class="hint">
        This is your only authenticator, so it cannot be removed. Add another one first.
      </p>
      <p v-if="notice" role="status">{{ notice }}</p>
    </section>

    <section class="panel" aria-labelledby="sec-add">
      <h2 id="sec-add">Add an authenticator</h2>
      <div v-if="stage === 'list'">
        <p class="hint">
          Use this to move to a passwords app (such as Apple Passwords, 1Password or Bitwarden) or to add a
          spare phone. The picture is shown once, so scan it right away.
        </p>
        <button type="button" @click="startAdd">Add an authenticator</button>
      </div>
      <form v-else-if="stage === 'name'" novalidate @submit.prevent="createFactor">
        <label for="sec-name">Name (so you can tell them apart)</label>
        <input id="sec-name" ref="nameInput" v-model="name" maxlength="40" placeholder="Passwords app" required />
        <div class="row-actions">
          <button type="submit" :disabled="busy">Continue</button>
          <button type="button" class="secondary" @click="cancelAdd">Cancel</button>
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
        <input id="sec-code" ref="codeInput" v-model="code" inputmode="numeric" autocomplete="one-time-code"
          maxlength="6" pattern="[0-9]{6}" required />
        <div class="row-actions">
          <button type="submit" :disabled="busy">Confirm</button>
          <button type="button" class="secondary" @click="cancelAdd">Cancel</button>
        </div>
      </form>
    </section>

    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  </div>
</template>
