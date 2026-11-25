import { z } from 'zod';
import { api } from './api';
import { email, healthResponse, meResponse } from '../contract';

// Test mode fields, kept here until the next `npm run sync-contract` brings
// them in from the API's contract (where they already are). Optional, so the
// page works the same against an API without test mode.
export const healthWithTestMode = healthResponse.and(z.object({ testMode: z.boolean().optional() }));
export const meWithTestMode = meResponse.and(z.object({ testMode: z.boolean().optional() }));
export const testSignInRequest = z.object({ email, key: z.string().min(1).max(500) });
export const testSignInResponse = z.object({ role: z.enum(['admin', 'client']) });

let cached: Promise<boolean> | null = null;

/**
 * Is test mode on for this address? The API decides: only on preview links,
 * never on the portal address or prod, and only while the owner has set the
 * TEST_MODE_KEY secret (see the API's README, "Test mode").
 */
export function testModeAvailable(): Promise<boolean> {
  cached ??= api('/health', {}, healthWithTestMode)
    .then((h) => h.testMode === true)
    .catch(() => false);
  return cached;
}

/** Tests only: forget the cached answer. */
export function forgetTestMode() {
  cached = null;
}
