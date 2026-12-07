import { adminApi } from './adminApi';

/** Each client's current project name, by client id, so a notification can say which project it belongs to.
 *  The names are a nicety: if they cannot load, notifications still work without them. */
export async function loadProjectNames(): Promise<Record<string, string>> {
  try {
    const out: Record<string, string> = {};
    for (const c of await adminApi.listClients()) if (c.projectName) out[c.id] = c.projectName;
    return out;
  } catch {
    return {};
  }
}
