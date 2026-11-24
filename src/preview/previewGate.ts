import { api } from '../lib/api';
import { healthResponse } from '../contract';

let cached: Promise<boolean> | null = null;

/**
 * The preview screens show sample data only, and never exist on the live
 * portal: they open only where the API reports local, dev or uat.
 */
export function previewAllowed(): Promise<boolean> {
  cached ??= api('/health', {}, healthResponse)
    .then((h) => h.environment !== null && h.environment !== 'prod')
    .catch(() => false);
  return cached;
}
