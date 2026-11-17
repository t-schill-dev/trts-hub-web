import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import { router } from './router';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/montserrat/700.css';
import './style.css';
import './portal.css';
import { site } from './config/site';

// One switch picks the look (design.md section 11): VITE_PORTAL_VARIANT in .env.
document.documentElement.dataset.variant = site.variant;

createApp(App).use(createPinia()).use(router).mount('#app');
