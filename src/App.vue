<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useSession } from './stores/session';
import { watchIdle } from './lib/idle';
import { site } from './config/site';
import { api } from './lib/api';
import { healthResponse } from './contract';

/** Which environment this is, from the API. Shown everywhere except prod. */
const environment = ref<string | null>(null);
const ENV_LABEL: Record<string, string> = { local: 'Local', dev: 'Dev preview', uat: 'UAT (test)' };
onMounted(async () => {
  try {
    environment.value = (await api('/health', {}, healthResponse)).environment;
  } catch {
    environment.value = null;
  }
});

const session = useSession();
const router = useRouter();

let stopIdle: (() => void) | undefined;
watch(
  () => session.signedIn,
  (signedIn) => {
    stopIdle?.();
    stopIdle = signedIn
      ? watchIdle(async () => {
          await session.signOut();
          router.push({ name: 'sign-in', query: { reason: 'idle' } });
        })
      : undefined;
  },
  { immediate: true },
);
onUnmounted(() => stopIdle?.());

async function signOut() {
  await session.signOut();
  router.push({ name: 'sign-in' });
}
</script>

<template>
  <a class="skip" href="#main">Skip to main content</a>
  <p v-if="environment && ENV_LABEL[environment]" class="env-banner" role="note">
    {{ ENV_LABEL[environment] }} environment. Not the live portal.
  </p>
  <header class="site-header">
    <p class="brand">{{ site.brandName }}</p>
    <nav v-if="session.signedIn" aria-label="Main">
      <router-link v-if="session.isAdmin" :to="{ name: 'admin' }">Admin</router-link>
      <router-link :to="{ name: 'home' }">Overview</router-link>
      <button type="button" class="link" @click="signOut">Sign out</button>
    </nav>
  </header>
  <main id="main" tabindex="-1">
    <router-view />
  </main>
  <footer class="site-footer">
    <p>{{ site.replyPromise }}</p>
  </footer>
</template>
