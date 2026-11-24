import { defineStore } from 'pinia';
import { adminApi } from '../lib/adminApi';
import type { TeamSummaryResponse } from '../contract';

/** Unread team messages, for the menu badge and the Messages page. Staff only. */
export const useTeamUnread = defineStore('teamUnread', {
  state: () => ({ summary: null as TeamSummaryResponse | null }),
  getters: {
    total: (s) => s.summary?.totalUnread ?? 0,
  },
  actions: {
    async load() {
      try {
        this.summary = await adminApi.teamSummary();
      } catch {
        // Keep the last count; the next check tries again.
      }
    },
    clear() {
      this.summary = null;
    },
  },
});
