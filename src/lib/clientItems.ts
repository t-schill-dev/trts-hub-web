import type { RouteLocationRaw } from 'vue-router';
import type { ClientItem } from '../contract';

const WHERE: Record<ClientItem['area'], string> = { message: 'Messages', step: 'Getting started', deliverable: 'Project', requirement: 'Requirements' };
/** Where the client wrote it, in the words the client sees in their menu. */
export const areaLabel = (i: ClientItem) => WHERE[i.area];
/** "Dana Reyes at Harbor Health" */
export const itemHeading = (i: ClientItem) => `${i.authorName ?? 'Someone'} at ${i.organizationName}`;

const TAB: Record<ClientItem['area'], { tab: string; param: string | null }> = {
  message: { tab: 'messages', param: null },
  step: { tab: 'overview', param: 'step' },
  deliverable: { tab: 'overview', param: 'deliverable' },
  requirement: { tab: 'requirements', param: 'requirement' },
};
/** Where something a client wrote lives: the client's page, on the right tab, scrolled to the step, part or
 *  requirement, or to the message itself in the Messages tab. Used by notifications, Today and the Inbox. */
export function placeLink(i: { organizationId: string; area: ClientItem['area'] | 'note'; targetId?: string | null; id?: string }): RouteLocationRaw {
  const t = TAB[i.area === 'note' ? 'message' : i.area];
  const query: Record<string, string> = { tab: t.tab };
  if (t.param && i.targetId) query[t.param] = i.targetId;
  else if (i.id) {
    // a message, or a comment from before comments named their place: open the conversation at that entry
    query.tab = 'messages';
    query.message = i.id;
  }
  return { name: 'organization-project', params: { id: i.organizationId }, query };
}
/** The exact place the client wrote: the client's page, on the right tab, scrolled to the step, part or requirement. */
export function itemLink(i: ClientItem): RouteLocationRaw {
  return placeLink({ organizationId: i.organizationId, area: i.area, targetId: i.targetId, id: i.area === 'message' ? i.id : undefined });
}
