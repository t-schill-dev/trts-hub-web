import { createRouter, createWebHistory } from 'vue-router';
import { useSession } from './stores/session';
import { previewAllowed } from './preview/previewGate';
import { currentSide } from './lib/addressSide';

const comingSoon = () => import('./views/client/ComingSoonView.vue');
const staffSoon = () => import('./views/admin/StaffComingSoonView.vue');
/** A staff area from the plan that is not built yet (the menu still shows it). */
const staffLater = (area: string, path: string) => ({
  path: `/admin/${path}`,
  name: `admin-${area}`,
  component: staffSoon,
  props: { area },
});
/** A client area that arrives in a later phase (menu stays the same, D3). */
const later = (name: string) => ({
  path: `/${name}`,
  name,
  component: comingSoon,
  props: { area: name },
  meta: { client: true },
});

// Route guards are only for convenience (sending people to the right screen).
// The API and the database decide who may see data.
export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: () => import('./views/HomeView.vue'), meta: { client: true } },
    {
      path: '/getting-started',
      name: 'getting-started',
      component: () => import('./views/client/GettingStartedView.vue'),
      meta: { client: true },
    },
    { path: '/project', name: 'project', component: () => import('./views/client/ProjectView.vue'), meta: { client: true } },
    { path: '/actions', name: 'actions', component: () => import('./views/client/ActionsView.vue'), meta: { client: true } },
    { path: '/messages', name: 'messages', component: () => import('./views/client/MessagesView.vue'), meta: { client: true } },
    { path: '/files', name: 'files', component: () => import('./views/client/FilesView.vue'), meta: { client: true } },
    { path: '/requirements', name: 'requirements', component: () => import('./views/client/RequirementsView.vue'), meta: { client: true } },
    later('invoices'),
    { path: '/updates', name: 'updates', component: () => import('./views/client/UpdatesView.vue'), meta: { client: true } },
    { path: '/help', name: 'help', component: () => import('./views/client/HelpView.vue'), meta: { client: true } },
    { path: '/account', name: 'account', component: () => import('./views/client/AccountView.vue'), meta: { client: true } },
    { path: '/more', name: 'more', component: () => import('./views/client/MoreView.vue'), meta: { client: true } },
    { path: '/sign-in', name: 'sign-in', component: () => import('./views/SignInView.vue') },
    { path: '/admin', name: 'admin', component: () => import('./views/AdminView.vue') },
    // Organizations: one list, and one record per organization with a Contact tab and, for a client or a
    // project, a Project tab. Addresses from before the rename redirect to the new ones.
    { path: '/admin/clients', redirect: { name: 'admin' } },
    { path: '/admin/clients/new', redirect: { name: 'organization-new' } },
    { path: '/admin/clients/:id/start-project', redirect: (to) => ({ name: 'organization-start-project', params: { id: to.params.id } }) },
    { path: '/admin/contacts', redirect: { name: 'organizations' } },
    { path: '/admin/contacts/import', redirect: { name: 'organizations-import' } },
    { path: '/admin/contacts/:leadId/invite', redirect: (to) => ({ name: 'organization-invite', params: { leadId: to.params.leadId } }) },
    { path: '/admin/clients/:id', redirect: (to) => ({ name: 'organization-project', params: { id: to.params.id }, hash: to.hash }) },
    { path: '/admin/contacts/:id', redirect: (to) => ({ name: 'organization', params: { id: to.params.id }, hash: to.hash }) },
    { path: '/admin/records/:id', redirect: (to) => ({ name: 'organization', params: { id: to.params.id }, hash: to.hash }) },
    { path: '/admin/records/:id/portal', redirect: (to) => ({ name: 'organization-project', params: { id: to.params.id }, hash: to.hash }) },
    { path: '/admin/organizations', name: 'organizations', component: () => import('./views/admin/CrmContactsView.vue') },
    { path: '/admin/organizations/new', name: 'organization-new', component: () => import('./views/admin/AddClientView.vue') },
    { path: '/admin/organizations/import', name: 'organizations-import', component: () => import('./views/admin/ImportContactsView.vue') },
    {
      path: '/admin/organizations/:id',
      component: () => import('./views/admin/RecordShell.vue'),
      props: true,
      children: [
        { path: '', name: 'organization', component: () => import('./views/admin/CrmContactView.vue'), props: true },
        { path: 'project', name: 'organization-project', component: () => import('./views/admin/ClientView.vue'), props: true },
      ],
    },
    { path: '/admin/organizations/:id/start-project', name: 'organization-start-project', component: () => import('./views/admin/StartProjectView.vue'), props: true },
    { path: '/admin/organizations/:leadId/invite', name: 'organization-invite', component: () => import('./views/admin/AddClientView.vue'), props: true },
    { path: '/admin/pipeline', name: 'admin-pipeline', component: () => import('./views/admin/CrmPipelineView.vue') },
    { path: '/admin/connect/claude', name: 'admin-connect-claude', component: () => import('./views/admin/ConnectClaudeView.vue') },
    { path: '/admin/tasks', name: 'admin-tasks', component: () => import('./views/admin/TasksView.vue') },
    { path: '/admin/today', name: 'admin-today', component: () => import('./views/admin/TodayView.vue') },
    // Ask Claude shows Coming soon until the API key is set on the server, then opens by itself (AskGateView).
    { path: '/admin/ask', name: 'admin-ask', component: () => import('./views/admin/AskGateView.vue') },
    // Quick actions became the "Quick add with a command" panel on the Tasks page.
    { path: '/admin/quick', name: 'admin-quick', redirect: { name: 'admin-tasks' } },
    { path: '/admin/calendar', name: 'admin-calendar', component: () => import('./views/admin/CalendarView.vue') },
    { path: '/admin/messages', name: 'admin-messages', component: () => import('./views/admin/MessagesView.vue') },
    // The Client inbox page is retired: client conversations live in Messages. Old links (?thread=<project>) still land on the project.
    { path: '/admin/inbox', name: 'admin-inbox', redirect: (to) => ({ name: 'admin-messages', query: typeof to.query.thread === 'string' ? { project: to.query.thread } : {} }) },
    // The old Notifications address and name keep working.
    { path: '/admin/notifications', name: 'admin-notifications', redirect: { name: 'admin-inbox' } },
    { path: '/admin/funnel', name: 'admin-funnel', component: () => import('./views/admin/FunnelView.vue') },
    { path: '/admin/projects', name: 'admin-projects', component: () => import('./views/admin/ProjectStagesView.vue') },
    { path: '/admin/invoices', redirect: { name: 'admin-accounting-invoices' } },
    {
      path: '/admin/accounting',
      component: () => import('./views/admin/AccountingView.vue'),
      children: [
        { path: '', name: 'admin-accounting', redirect: { name: 'admin-accounting-invoices' } },
        { path: 'invoices', name: 'admin-accounting-invoices', component: () => import('./views/admin/AccountingInvoicesView.vue') },
        { path: 'books', name: 'admin-accounting-books', component: () => import('./views/admin/AccountingBooksView.vue') },
      ],
    },
    { path: '/admin/email', name: 'admin-email', component: () => import('./views/admin/EmailView.vue') },
    // Marketing is built (views/admin/MarketingView.vue) but marked Coming soon for now.
    staffLater('marketing', 'marketing'),
    { path: '/admin/reports', name: 'admin-reports', component: () => import('./views/admin/ReportsView.vue') },
    { path: '/admin/preview-client', name: 'admin-preview-client', component: () => import('./views/admin/PreviewClientView.vue') },
    // Settings: one shell with the bar of pages on top; each page keeps its own address.
    {
      path: '/admin/settings',
      component: () => import('./views/admin/SettingsShell.vue'),
      children: [
        { path: '', name: 'admin-settings', redirect: { name: 'admin-templates' } },
        { path: 'steps', name: 'admin-steps', redirect: { name: 'admin-templates', query: { section: 'onboarding' } } },
        { path: 'templates', name: 'admin-templates', component: () => import('./views/admin/TemplatesView.vue') },
        { path: 'team', name: 'admin-team', component: () => import('./views/admin/TeamView.vue') },
        { path: 'security', name: 'admin-security', component: () => import('./views/admin/SecurityView.vue') },
        { path: 'follow-up-timing', name: 'admin-follow-up-timing', component: () => import('./views/admin/FollowUpTimingView.vue') },
        { path: 'automations', name: 'admin-automations', component: () => import('./views/admin/AutomationsView.vue') },
        { path: 'signatures', name: 'admin-signatures', component: () => import('./views/admin/SignaturesSettingsView.vue') },
        { path: 'claude', name: 'admin-claude', component: () => import('./views/admin/ClaudeSettingsView.vue') },
        { path: 'later', name: 'admin-settings-later', component: () => import('./views/admin/SettingsView.vue') },
      ],
    },
    { path: '/admin/steps', redirect: { name: 'admin-templates', query: { section: 'onboarding' } } },
    { path: '/admin/more', name: 'admin-more', component: () => import('./views/admin/StaffMoreView.vue') },
    // Relationship-management preview: sample data only, never on prod (see previewGate).
    { path: '/preview/client', name: 'preview-client', component: () => import('./preview/ClientPreviewView.vue'), meta: { preview: true } },
    {
      path: '/preview',
      component: () => import('./preview/PreviewShell.vue'),
      meta: { preview: true },
      redirect: { name: 'preview-today' },
      children: [
        { path: 'today', name: 'preview-today', component: () => import('./preview/TodayView.vue'), meta: { preview: true } },
        { path: 'pipeline', name: 'preview-pipeline', component: () => import('./preview/PipelineView.vue'), meta: { preview: true } },
        { path: 'funnel', name: 'preview-funnel', component: () => import('./preview/FunnelView.vue'), meta: { preview: true } },
        { path: 'contacts', name: 'preview-contacts', component: () => import('./preview/ContactsView.vue'), meta: { preview: true } },
        { path: 'contacts/youth-camp', name: 'preview-contact', component: () => import('./preview/ContactView.vue'), meta: { preview: true } },
        { path: 'messages', name: 'preview-messages', component: () => import('./preview/MessagesView.vue'), meta: { preview: true } },
      ],
    },
    { path: '/:rest(.*)*', name: 'not-found', component: () => import('./views/NotFoundView.vue') },
  ],
});

router.beforeEach(async (to) => {
  if (to.matched.some((r) => r.meta.preview)) return (await previewAllowed()) ? true : { name: 'not-found' };
  const session = useSession();
  if (!session.loaded) await session.load();
  const adminRoute = typeof to.name === 'string' && to.name.startsWith('admin');
  // Two addresses, two sides: `hub.` is for staff and `portal.` for clients. Someone signed in on the wrong
  // address is signed out and told where to go (after the code was checked, so the screen never says whether
  // an email exists). Other addresses (previews, local) show both sides.
  const side = currentSide();
  if (session.signedIn && to.name !== 'not-found') {
    const wrong = side === 'staff' && !session.isAdmin ? 'client' : side === 'client' && session.isAdmin ? 'staff' : null;
    if (wrong) {
      await session.signOut();
      return { name: 'sign-in', query: { wrong } };
    }
  }
  // A page of the other side is the normal "not found" page, with the address kept as typed.
  // The start page "/" stays on both: it sends each person to their own screen.
  const otherSidePage = side === 'staff' ? Boolean(to.meta.client) && to.name !== 'home' : side === 'client' ? adminRoute : false;
  if (otherSidePage) return { name: 'not-found', params: { rest: to.path.split('/').slice(1) }, query: to.query, hash: to.hash };
  if (to.name === 'sign-in') return session.signedIn ? { name: session.isAdmin ? 'admin-today' : 'home' } : true;
  if (to.name === 'not-found') return true;
  if (!session.signedIn) return { name: 'sign-in' };
  if (adminRoute && !session.isAdmin) return { name: 'home' };
  // The client screens belong to client people; the admin works in the console.
  if (to.meta.client && session.isAdmin) return { name: 'admin-today' };
  // The authenticator step happens on the Admin page; send the admin there first.
  if (adminRoute && to.name !== 'admin' && session.me?.needsSecondStep) return { name: 'admin' };
  return true;
});
