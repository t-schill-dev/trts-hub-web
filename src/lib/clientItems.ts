import type { ClientItem } from '../contract';

const WHERE: Record<ClientItem['area'], string> = { message: 'Messages', step: 'Getting started', deliverable: 'Project', requirement: 'Requirements' };
/** Where the client wrote it, in the words the client sees in their menu. */
export const areaLabel = (i: ClientItem) => WHERE[i.area];
/** "Dana Reyes at Harbor Health" */
export const itemHeading = (i: ClientItem) => `${i.authorName ?? 'Someone'} at ${i.organizationName}`;
