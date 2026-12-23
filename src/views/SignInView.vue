<script setup lang="ts">
import ProblemNote from '../components/ProblemNote.vue';
import { describe } from '../lib/problems';
import BaseInput from '../ui/BaseInput.vue';
import BaseButton from '../ui/BaseButton.vue';
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ApiError } from '../lib/api';
import PortalIcon from '../components/PortalIcon.vue';
import { useSession } from '../stores/session';
import { testModeAvailable } from '../lib/testMode';
import { addressOfSide } from '../lib/addressSide';
import { mountTurnstile, turnstileSiteKey, type TurnstileHandle } from '../lib/turnstile';

const session = useSession();
const router = useRouter();
const route = useRoute();

const email = ref('');
const code = ref('');
const step = ref<'email' | 'code'>('email');
const busy = ref(false);
const message = ref('');
const problem = ref('');
const helpNote = ref(false);
const codeInput = ref<HTMLInputElement | null>(null);
const checkBox = ref<HTMLElement | null>(null);
let check: TurnstileHandle | null = null;
const checkFailed = ref(false);

const idleNotice = computed(() => route.query.reason === 'idle');
const expiredNotice = computed(() => route.query.reason === 'expired');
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
    helpNote.value = false;
    document.getElementById('email')?.focus();
    return;
  }
  if (check && !check.token()) {
    problem.value = 'Please wait for the security check above to finish, then try again.';
    helpNote.value = false;
    return;
  }
  busy.value = true;
  try {
    await session.requestCode(email.value.trim(), check?.token());
    message.value =
      'If this email has access, a code is on its way. It can take a minute to arrive. If you cannot find it, please check your spam or junk folder.';
    check?.remove();
    check = null;
    step.value = 'code';
    await nextTick();
    codeInput.value?.focus();
  } catch (e) {
    const r = describe(e, 'We could not send the code just now. Please try again in a moment.', {
      invalid_email: 'That email address does not look right. Please check it and try again.',
      too_many_requests: TOO_MANY,
      captcha_failed: 'The security check did not pass. Please try it again.',
    });
    problem.value = r.text;
    helpNote.value = r.help;
  } finally {
    check?.reset(); // a token works once (no-op when the form has been replaced)
    busy.value = false;
  }
}

async function checkCode() {
  problem.value = '';
  if (!/^\d{6,8}$/.test(code.value.trim())) {
    problem.value = 'Type the code from the email. Only the numbers, no spaces.';
    helpNote.value = false;
    document.getElementById('code')?.focus();
    return;
  }
  busy.value = true;
  try {
    await session.verifyCode(email.value.trim(), code.value.trim());
    await router.push({ name: session.isAdmin ? 'admin-today' : 'home' });
  } catch (e) {
    // Your entries stay in the form so you can fix them.
    // A wrong or old code is the person's to fix; a server failure is ours, and is not blamed on the code.
    const r = describe(e, 'That code did not work. Check the digits, or go back to ask for a new code.', {
      too_many_requests: TOO_MANY,
    });
    problem.value = r.text;
    helpNote.value = r.help;
  } finally {
    busy.value = false;
  }
}

// Test mode (your own computer only, while TEST_MODE=on in the API's .dev.vars).
const testMode = ref(false);
const testEmail = ref('');
const testProblem = ref('');
let siteKey: string | null = null;

/** The check lives inside the email form, which is replaced by the code form, so it is mounted again each time the email form shows. */
async function showCheck() {
  check?.remove();
  check = null;
  checkFailed.value = false;
  await nextTick();
  if (!siteKey || !checkBox.value) return;
  try {
    check = await mountTurnstile(checkBox.value, siteKey);
  } catch {
    checkFailed.value = true;
  }
}

onMounted(async () => {
  testMode.value = await testModeAvailable();
  siteKey = await turnstileSiteKey();
  if (siteKey) await showCheck();
});
onBeforeUnmount(() => check?.remove());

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
    await router.push({ name: session.isAdmin ? 'admin-today' : 'home' });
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
  if (siteKey) void showCheck();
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

    <ProblemNote v-if="session.loadProblem" :text="session.loadProblem.text" :help="session.loadProblem.help" />

    <p v-if="expiredNotice" class="note" role="status">
      Your sign-in ended, so we signed you out to keep your account safe. Nothing was lost. Please sign in again.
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
      <div ref="checkBox" class="check-box"></div>
      <p v-if="checkFailed" class="problem" role="alert">
        The security check could not load. Please reload the page, or turn off any blocker for this site.
      </p>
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
        @keydown.enter.prevent="checkCode"
      />
      <div class="row-actions">
        <BaseButton type="submit" :disabled="busy">Sign in</BaseButton>
        <BaseButton type="button" variant="link" class="small-link" @click="back">Other email</BaseButton>
      </div>
    </form>

    <ProblemNote :text="problem" :help="helpNote" />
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
