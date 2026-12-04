import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import { router } from './router';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/source-serif-4/600.css';
import './tokens.css';
import './style.css';
import './portal.css';

// A tab that was open during a deploy asks for a page file that no longer exists, and the
// server answers with the app's HTML instead. Then the screen change fails silently. Reload
// the page once to get the new files; the session guard stops a reload loop.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    if (sessionStorage.getItem('trts-reloaded-for-deploy')) return;
    sessionStorage.setItem('trts-reloaded-for-deploy', '1');
  } catch {
    // Storage blocked: still reload, the loop is then only possible if the new files fail too.
  }
  window.location.reload();
});

createApp(App).use(createPinia()).use(router).mount('#app');
