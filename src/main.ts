import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import { router } from './router';
import { onSessionExpired } from './lib/api';
import { useSession } from './stores/session';
import { currentSide, tabTitleFor } from './lib/addressSide';
import { watchTables } from './lib/stackTables';
import { isStaleFileError, reloadForDeploy } from './lib/staleTab';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/source-serif-4/600.css';
import './tokens.css';
import './motion.css';
import './style.css';
import './ui/ui.css';
import './ui/lists.css';
import './portal.css';
import './preview/preview.css'; // row lists, tags and Today grid used by live screens too

document.title = tabTitleFor(currentSide());

// Recover a tab left open across a deploy (see lib/staleTab.ts).
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  reloadForDeploy();
});
router.onError((error) => {
  if (isStaleFileError(error)) reloadForDeploy();
});

const app = createApp(App).use(createPinia()).use(router);
// A page left open past the end of the session: say so and go to sign-in, instead of
// showing "could not load" on every screen.
onSessionExpired(() => {
  const session = useSession();
  if (!session.signedIn) return;
  session.me = null;
  void router.push({ name: 'sign-in', query: { reason: 'expired' } });
});
app.mount('#app');
watchTables();
