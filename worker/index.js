// Runs only for /api/* (see run_worker_first in wrangler.jsonc); everything
// else is served straight from the built app.
//
// On the portal address, Cloudflare sends /api/* to the API Worker before this
// Worker sees it, so this code is not used there. On preview links (and the
// workers.dev address) there is no such route, so this hands /api/* to the API
// Worker through a service binding. The page keeps one address, so the
// sign-in cookie works the same as on the portal.
export default {
  async fetch(request, env) {
    if (!env.API) return Response.json({ error: 'api_not_connected' }, { status: 503 });
    return env.API.fetch(request);
  },
};
