import { api } from './api';
import { healthResponse } from '../contract';

let cached: Promise<boolean> | null = null;

/**
 * Is test mode on? The API decides: only when it runs on your own computer
 * with TEST_MODE=on (see the API's README, "Test mode"). Never on a deployed
 * environment.
 */
export function testModeAvailable(): Promise<boolean> {
  cached ??= api('/health', {}, healthResponse)
    .then((h) => h.testMode === true)
    .catch(() => false);
  return cached;
}

/** Tests only: forget the cached answer. */
export function forgetTestMode() {
  cached = null;
}
