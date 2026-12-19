import { defineStore } from 'pinia';
import { adminApi } from '../lib/adminApi';
import { playChime, soundOn } from '../lib/notifySound';
import type { TeamSummaryResponse } from '../contract';

/** Unread team messages (Messages) and unread client notifications (the bell), for the menu badges. Staff only. */
export const useTeamUnread = defineStore('teamUnread', {
  state: () => ({ summary: null as TeamSummaryResponse | null, notifications: 0, email: 0, leads: 0, heard: false, byClient: {} as Record<string, number> }),
  getters: {
    teamTotal: (s) => s.summary?.totalUnread ?? 0,
    /** The Notifications badge: what clients wrote that you have not read. */
    notificationsTotal: (s) => s.notifications,
    /** The Email badge: unread conversations in the inbox (owner only). */
    emailTotal: (s) => s.email,
    /** The Leads badge in the Email menu: new senders waiting for your decision (owner only). */
    leadsTotal: (s) => s.leads,
    total(): number {
      return this.teamTotal + this.notifications + this.email;
    },
  },
  actions: {
    async load(owner = false) {
      // Each part keeps its last answer if it fails; the next check tries again.
      await Promise.all([
        owner ? adminApi.mailUnread().then((r) => ((this.email = r.unread), (this.leads = r.leads))).catch(() => undefined) : Promise.resolve(),
        adminApi.teamSummary().then((r) => (this.summary = r)).catch(() => undefined),
        adminApi.clientItems().then((r) => {
          this.take(r.unread);
          // Per client: unread messages and unread comments together (the sidebar badge on a favorite).
          const by: Record<string, number> = {};
          for (const i of r.items) if (!i.read) by[i.organizationId] = (by[i.organizationId] ?? 0) + 1;
          this.byClient = by;
        }).catch(() => undefined),
      ]);
    },
    /** Re-count the unread inbox mail (after a change in the Email page). */
    async refreshEmail() {
      await adminApi.mailUnread().then((r) => ((this.email = r.unread), (this.leads = r.leads))).catch(() => undefined);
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
      this.email = 0;
      this.leads = 0;
      this.heard = false;
      this.byClient = {};
    },
  },
});
