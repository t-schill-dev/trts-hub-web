import { defineStore } from 'pinia';
import { api, ApiError } from '../lib/api';

export interface Me {
  role: 'client' | 'admin';
  email: string;
  displayName?: string;
  isApprover?: boolean;
  needsSecondStep?: boolean;
}

export const useSession = defineStore('session', {
  state: () => ({ me: null as Me | null, loaded: false }),
  getters: {
    signedIn: (s) => s.me !== null,
    isAdmin: (s) => s.me?.role === 'admin',
  },
  actions: {
    /** Ask the API who we are. 401/403 simply means "not signed in". */
    async load() {
      try {
        this.me = await api<Me>('/me');
      } catch (e) {
        if (!(e instanceof ApiError) || ![401, 403].includes(e.status)) throw e;
        this.me = null;
      }
      this.loaded = true;
    },
    async requestCode(email: string) {
      await api('/auth/request-code', { method: 'POST', body: { email } });
    },
    async verifyCode(email: string, code: string) {
      await api('/auth/verify-code', { method: 'POST', body: { email, code } });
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
