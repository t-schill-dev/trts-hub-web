<script setup lang="ts">
import BaseInput from '../ui/BaseInput.vue';
import BaseButton from '../ui/BaseButton.vue';
import { computed, nextTick, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ApiError } from '../lib/api';
import PortalIcon from '../components/PortalIcon.vue';
import { useSession } from '../stores/session';
import { testModeAvailable } from '../lib/testMode';
import { addressOfSide } from '../lib/addressSide';
import { signInSiteKey } from '../lib/turnstile';
import TurnstileWidget from '../components/TurnstileWidget.vue';

const session = useSession();
const router = useRouter();
const route = useRoute();

const email = ref('');
const code = ref('');
const step = ref<'email' | 'code'>('email');
const busy = ref(false);
const message = ref('');
const problem = ref('');
const codeInput = ref<HTMLInputElement | null>(null);

// The bot check (Cloudflare Turnstile). No site key means no check (your own computer).
const siteKey = ref<string | null>(null);
const checkToken = ref<string | null>(null);
const checkBlocked = ref(false);
const widget = ref<InstanceType<typeof TurnstileWidget> | null>(null);
signInSiteKey().then((k) => (siteKey.value = k));

const idleNotice = computed(() => route.query.reason === 'idle');
// Signed in on the other side's address: the router signed the person out and sent them here.
const wrongAddress = computed(() => {
  const side = route.query.wrong === 'client' ? 'client' : route.query.wrong === 'staff' ? 'staff' : null;
  if (!side) return null;
  return { who: side === 'client' ? 'Clients' : 'Staff', url: addressOfSide(side) };
});

// The API allows a few sign-in attempts a minute from one place (429 too_many_requests).
const TOO_MANY = 'Too many tries in a short time. Please wait a minute, then try again.';

async function sendCode() {
  problem.value = '';
  if (!/^\S+@\S+\.\S+$/.test(email.value.trim())) {
    problem.value = 'Type your email address, for example name@organization.org.';
    document.getElementById('email')?.focus();
    return;
  }
  if (siteKey.value && !checkToken.value) {
    problem.value = checkBlocked.value
      ? 'The security check could not load. Turn off any blocker for this page, reload, and try again.'
      : 'Please wait for the security check to finish, then press Send code.';
    return;
  }
  busy.value = true;
  try {
    await session.requestCode(email.value.trim(), checkToken.value ?? undefined);
    message.value =
      'If this email has access, a code is on its way. It can take a minute to arrive. If you cannot find it, please check your spam or junk folder.';
    step.value = 'code';
    await nextTick();
    codeInput.value?.focus();
  } catch (e) {
    problem.value =
      e instanceof ApiError && e.code === 'invalid_email'
        ? 'That email address does not look right. Please check it and try again.'
        : e instanceof ApiError && e.code === 'too_many_requests'
          ? TOO_MANY
          : e instanceof ApiError && e.code === 'captcha_failed'
            ? 'The security check did not pass. Please try it again.'
            : 'We could not send the code just now. Please try again in a moment.';
  } finally {
    busy.value = false;
    widget.value?.reset(); // a check works once
  }
}

async function checkCode() {
  problem.value = '';
  if (!/^\d{6,8}$/.test(code.value.trim())) {
    problem.value = 'Type the code from the email. Only the numbers, no spaces.';
    document.getElementById('code')?.focus();
    return;
  }
  busy.value = true;
  try {
    await session.verifyCode(email.value.trim(), code.value.trim());
    await router.push({ name: session.isAdmin ? 'admin' : 'home' });
  } catch (e) {
    // Your entries stay in the form so you can fix them.
    problem.value =
      e instanceof ApiError && e.code === 'too_many_requests'
        ? TOO_MANY
        : 'That code did not work. Check the 6 digits, or go back to ask for a new code.';
  } finally {
    busy.value = false;
  }
}

// Test mode (your own computer only, while TEST_MODE=on in the API's .dev.vars).
const testMode = ref(false);
const testEmail = ref('');
const testProblem = ref('');
onMounted(async () => {
  testMode.value = await testModeAvailable();
});

async function testSignIn() {
  testProblem.value = '';
  if (!testEmail.value.trim()) {
    testProblem.value = 'Type the email of an admin or client first.';
    document.getElementById('test-email')?.focus();
    return;
  }
  busy.value = true;
  try {
    await session.testSignIn(testEmail.value.trim());
    await router.push({ name: session.isAdmin ? 'admin' : 'home' });
  } catch (e) {
    testProblem.value =
      e instanceof ApiError && e.code === 'too_many_requests'
        ? TOO_MANY
        : 'Test sign-in did not work. Check that this email belongs to an active admin or client.';
  } finally {
    busy.value = false;
  }
}

function back() {
  step.value = 'email';
  code.value = '';
  message.value = '';
  problem.value = '';
}
</script>

<template>
  <section class="card narrow">
    <h1>Sign in</h1>
    <p v-if="idleNotice" class="note" role="status">
      You were signed out after 30 minutes of no activity. Nothing was lost.
    </p>

    <p v-if="wrongAddress" class="note" role="status">
      {{ wrongAddress.who }} sign in at
      <a v-if="wrongAddress.url" :href="wrongAddress.url">{{ wrongAddress.url.replace(/^https?:\/\//, '') }}</a>
      <template v-else>the other address</template>. You were signed out here.
    </p>

    <form v-if="step === 'email'" novalidate @submit.prevent="sendCode">
      <p>Enter the email address we invited. We will send you a sign-in code. There is no password.</p>
      <label for="email">Email address</label>
      <BaseInput id="email" v-model="email" type="email" autocomplete="email" inputmode="email" required />
      <TurnstileWidget
        v-if="siteKey"
        ref="widget"
        :site-key="siteKey"
        @token="checkToken = $event"
        @unavailable="checkBlocked = true"
      />
      <BaseButton type="submit" :disabled="busy" icon="send">Send code</BaseButton>
    </form>

    <form v-else novalidate @submit.prevent="checkCode">
      <p id="sent" class="ok-note" role="status"><PortalIcon name="check" /> {{ message }}</p>
      <label for="code">Code from the email</label>
      <BaseInput
        id="code"
        ref="codeInput"
        v-model="code"
        inputmode="numeric"
        autocomplete="one-time-code"
        maxlength="8"
        pattern="[0-9]{6,8}"
        aria-describedby="sent"
        required
      />
      <div class="row-actions">
        <BaseButton type="submit" :disabled="busy">Sign in</BaseButton>
        <BaseButton type="button" variant="link" class="small-link" @click="back">Other email</BaseButton>
      </div>
    </form>

    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  </section>

  <section v-if="testMode" class="card narrow test-mode-card" aria-labelledby="test-mode-title">
    <h2 id="test-mode-title">Test mode</h2>
    <p>
      For testing the screens on your own computer only. Signs in without the emailed code or the
      authenticator. It never works on the live portal.
    </p>
    <form novalidate @submit.prevent="testSignIn">
      <label for="test-email">Email of an admin or client in the portal</label>
      <BaseInput id="test-email" v-model="testEmail" type="email" autocomplete="off" inputmode="email" required />
      <BaseButton type="submit" :disabled="busy">Sign in for testing</BaseButton>
    </form>
    <p v-if="testProblem" class="problem" role="alert">{{ testProblem }}</p>
  </section>
</template>
