import { createRouter, createWebHistory } from 'vue-router';
import { useSession } from './stores/session';

// Route guards are only for convenience (sending people to the right screen).
// The API and the database decide who may see data.
export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: () => import('./views/HomeView.vue') },
    { path: '/sign-in', name: 'sign-in', component: () => import('./views/SignInView.vue') },
    { path: '/admin', name: 'admin', component: () => import('./views/AdminView.vue') },
    { path: '/:rest(.*)*', name: 'not-found', component: () => import('./views/NotFoundView.vue') },
  ],
});

router.beforeEach(async (to) => {
  const session = useSession();
  if (!session.loaded) await session.load();
  if (to.name === 'sign-in') return session.signedIn ? { name: 'home' } : true;
  if (to.name === 'not-found') return true;
  if (!session.signedIn) return { name: 'sign-in' };
  if (to.name === 'admin' && !session.isAdmin) return { name: 'home' };
  return true;
});
