import { defineStore } from 'pinia';
import { api, ApiError, requestBody } from '../lib/api';
import { requestCodeRequest, verifyCodeRequest } from '../contract';
import { meWithTestMode, testSignInRequest, testSignInResponse } from '../lib/testMode';

/** Who is signed in. Checked against the shared contract (GET /me). */
export interface Me {
  role: 'client' | 'admin';
  email: string;
  displayName?: string;
  isApprover?: boolean;
  needsSecondStep?: boolean;
  /** Owner changes records; assistant reads everything and changes nothing. */
  staffRole?: 'owner' | 'assistant';
  /** Signed in through test mode (preview links only): every page shows a TEST MODE banner. */
  testMode?: boolean;
}

export const useSession = defineStore('session', {
  state: () => ({ me: null as Me | null, loaded: false }),
  getters: {
    signedIn: (s) => s.me !== null,
    isAdmin: (s) => s.me?.role === 'admin',
    isOwner: (s) => s.me?.role === 'admin' && (s.me.staffRole ?? 'owner') === 'owner',
  },
  actions: {
    /** Ask the API who we are. 401/403 simply means "not signed in". */
    async load() {
      try {
        this.me = (await api('/me', {}, meWithTestMode)) as Me;
      } catch (e) {
        if (!(e instanceof ApiError) || ![401, 403].includes(e.status)) throw e;
        this.me = null;
      }
      this.loaded = true;
    },
    async requestCode(email: string) {
      await api('/auth/request-code', { method: 'POST', body: requestBody(requestCodeRequest, { email }) });
    },
    async verifyCode(email: string, code: string) {
      await api('/auth/verify-code', { method: 'POST', body: requestBody(verifyCodeRequest, { email, code }) });
      await this.load();
    },
    /** Test mode only (preview links): email plus the test key, no code or authenticator. */
    async testSignIn(email: string, key: string) {
      await api('/auth/test-sign-in', { method: 'POST', body: requestBody(testSignInRequest, { email, key }) }, testSignInResponse);
      await this.load();
    },
    async signOut() {
      try {
        await api('/auth/sign-out', { method: 'POST', body: {} });
      } finally {
        this.me = null;
      }
    },
  },
});
