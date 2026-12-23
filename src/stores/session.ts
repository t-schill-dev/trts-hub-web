import { defineStore } from 'pinia';
import { api, ApiError, requestBody } from '../lib/api';
import { describe, type Problem } from '../lib/problems';
import { meResponse, requestCodeRequest, testSignInRequest, testSignInResponse, verifyCodeRequest } from '../contract';

/** Who is signed in. Checked against the shared contract (GET /me). */
export interface Me {
  role: 'client' | 'admin';
  email: string;
  displayName?: string;
  isApprover?: boolean;
  needsSecondStep?: boolean;
  /** Owner changes records; assistant reads everything and changes nothing. */
  staffRole?: 'owner' | 'assistant';
  /** Signed in through test mode (your own computer only): every page shows a TEST MODE banner. */
  testMode?: boolean;
}

export const useSession = defineStore('session', {
  state: () => ({ me: null as Me | null, loaded: false, /** Set when the server could not say who is signed in (down or unreachable). */ loadProblem: null as Problem | null }),
  getters: {
    signedIn: (s) => s.me !== null,
    isAdmin: (s) => s.me?.role === 'admin',
    isOwner: (s) => s.me?.role === 'admin' && (s.me.staffRole ?? 'owner') === 'owner',
  },
  actions: {
    /** Ask the API who we are. 401/403 simply means "not signed in". */
    async load() {
      try {
        this.me = (await api('/me', {}, meResponse)) as Me;
      } catch (e) {
        if (!(e instanceof ApiError) || ![401, 403].includes(e.status)) {
          // Not "signed out": the server could not answer. Say so on the sign-in page, and ask again on the next visit.
          this.me = null;
          this.loadProblem = describe(e, 'We could not check your sign-in just now. Please reload the page in a moment.');
          return;
        }
        this.me = null;
      }
      this.loadProblem = null;
      this.loaded = true;
    },
    async requestCode(email: string, turnstileToken?: string) {
      await api('/auth/request-code', {
        method: 'POST',
        body: requestBody(requestCodeRequest, turnstileToken ? { email, turnstileToken } : { email }),
      });
    },
    async verifyCode(email: string, code: string) {
      await api('/auth/verify-code', { method: 'POST', body: requestBody(verifyCodeRequest, { email, code }) });
      await this.load();
    },
    /** Test mode only (your own computer): email, no code or authenticator. */
    async testSignIn(email: string) {
      await api('/auth/test-sign-in', { method: 'POST', body: requestBody(testSignInRequest, { email }) }, testSignInResponse);
      await this.load();
    },
    /** `idle` is the automatic sign-out: it keeps this browser trusted for the day. */
    async signOut(idle = false) {
      try {
        await api('/auth/sign-out', { method: 'POST', body: idle ? { idle: true } : {} });
      } finally {
        this.me = null;
      }
    },
  },
});
