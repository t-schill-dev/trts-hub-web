<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSession } from './stores/session';
import { watchIdle } from './lib/idle';
import { site } from './config/site';
import { api } from './lib/api';
import { healthResponse } from './contract';
import PortalLayout from './components/PortalLayout.vue';
import StaffLayout from './components/StaffLayout.vue';
import PortalIcon from './components/PortalIcon.vue';
import { useOverview } from './stores/overview';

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
const route = useRoute();

let stopIdle: (() => void) | undefined;
watch(
  () => session.signedIn,
  (signedIn) => {
    stopIdle?.();
    stopIdle = signedIn
      ? watchIdle(async () => {
          await session.signOut();
          useOverview().clear();
          router.push({ name: 'sign-in', query: { reason: 'idle' } });
        })
      : undefined;
  },
  { immediate: true },
);
onUnmounted(() => stopIdle?.());

</script>

<template>
  <a class="skip" href="#main">Skip to main content</a>
  <p v-if="environment && ENV_LABEL[environment]" class="env-banner" role="region" aria-label="Environment notice">
    {{ ENV_LABEL[environment] }} environment. Not the live portal.
  </p>
  <p v-if="session.me?.testMode" class="test-mode-banner" role="region" aria-label="Test mode notice">
    <strong>TEST MODE</strong> Signed in without code or authenticator, for testing the screens only.
    Changes are saved to the portal database.
  </p>
  <router-view v-if="route.meta.preview" />
  <PortalLayout v-else-if="session.signedIn && !session.isAdmin">
    <router-view />
  </PortalLayout>
  <StaffLayout v-else-if="session.signedIn && session.isAdmin">
    <router-view />
  </StaffLayout>
  <div v-else class="signed-out">
    <header class="site-header">
      <p class="brand">
        <span class="logo-tile"><PortalIcon name="click" /></span>
        {{ site.brandName }}
      </p>
    </header>
    <main id="main" tabindex="-1">
      <router-view />
    </main>
    <footer class="site-footer">
      <p>{{ site.replyPromise }}</p>
    </footer>
  </div>
</template>
