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
    {
      path: '/admin/clients/new',
      name: 'admin-new-client',
      component: () => import('./views/admin/AddClientView.vue'),
    },
    {
      path: '/admin/clients/:id',
      name: 'admin-client',
      component: () => import('./views/admin/ClientView.vue'),
      props: true,
    },
    { path: '/admin/steps', name: 'admin-steps', component: () => import('./views/admin/DefaultStepsView.vue') },
    { path: '/:rest(.*)*', name: 'not-found', component: () => import('./views/NotFoundView.vue') },
  ],
});

router.beforeEach(async (to) => {
  const session = useSession();
  if (!session.loaded) await session.load();
  if (to.name === 'sign-in') return session.signedIn ? { name: 'home' } : true;
  if (to.name === 'not-found') return true;
  if (!session.signedIn) return { name: 'sign-in' };
  const adminRoute = typeof to.name === 'string' && to.name.startsWith('admin');
  if (adminRoute && !session.isAdmin) return { name: 'home' };
  // The authenticator step happens on the Admin page; send the admin there first.
  if (adminRoute && to.name !== 'admin' && session.me?.needsSecondStep) return { name: 'admin' };
  return true;
});
