import { defineStore } from 'pinia';
import { adminApi } from '../lib/adminApi';
import { playChime, soundOn } from '../lib/notifySound';
import type { ClientInboxResponse, TeamSummaryResponse } from '../contract';

/** Unread team messages and unread client messages, for the menu badge and the Messages page. Staff only. */
export const useTeamUnread = defineStore('teamUnread', {
  state: () => ({ summary: null as TeamSummaryResponse | null, inbox: null as ClientInboxResponse | null, notifications: 0, heard: false }),
  getters: {
    teamTotal: (s) => s.summary?.totalUnread ?? 0,
    clientTotal: (s) => s.inbox?.unreadTotal ?? 0,
    /** The Notifications badge: team notifications plus client messages. */
    notificationsTotal(): number {
      return this.notifications + this.clientTotal;
    },
    total(): number {
      return this.teamTotal + this.clientTotal;
    },
  },
  actions: {
    async load() {
      // Each part keeps its last answer if it fails; the next check tries again.
      await Promise.all([
        adminApi.teamSummary().then((r) => (this.summary = r)).catch(() => undefined),
        adminApi.teamNotifications().then((r) => this.take(r.unread)).catch(() => undefined),
        adminApi.clientInbox().then((r) => (this.inbox = r)).catch(() => undefined),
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
      this.inbox = null;
      this.notifications = 0;
      this.heard = false;
    },
  },
});
