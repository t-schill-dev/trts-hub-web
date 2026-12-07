import { defineStore } from 'pinia';
import { adminApi } from '../lib/adminApi';
import { playChime, soundOn } from '../lib/notifySound';
import type { TeamSummaryResponse } from '../contract';

/** Unread team messages (Messages) and unread client notifications (the bell), for the menu badges. Staff only. */
export const useTeamUnread = defineStore('teamUnread', {
  state: () => ({ summary: null as TeamSummaryResponse | null, notifications: 0, heard: false }),
  getters: {
    teamTotal: (s) => s.summary?.totalUnread ?? 0,
    /** The Notifications badge: what clients wrote that you have not read. */
    notificationsTotal: (s) => s.notifications,
    total(): number {
      return this.teamTotal + this.notifications;
    },
  },
  actions: {
    async load() {
      // Each part keeps its last answer if it fails; the next check tries again.
      await Promise.all([
        adminApi.teamSummary().then((r) => (this.summary = r)).catch(() => undefined),
        adminApi.clientItems().then((r) => this.take(r.unread)).catch(() => undefined),
      ]);
    },
    /** Set the unread count; a chime when it goes up after the first load. */
    take(n: number) {
      if (this.heard && n > this.notifications && soundOn()) playChime();
      this.notifications = n;
      this.heard = true;
    },
    clear() {
      this.summary = null;
      this.notifications = 0;
      this.heard = false;
    },
  },
});
