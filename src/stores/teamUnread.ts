import { defineStore } from 'pinia';
import { adminApi } from '../lib/adminApi';
import { playChime, soundOn } from '../lib/notifySound';
import { api } from '../lib/api';
import type { TeamSummaryResponse } from '../contract';

/** Unread team messages (Messages) and unread client notifications (the bell), for the menu badges. Staff only. */
export const useTeamUnread = defineStore('teamUnread', {
  state: () => ({ summary: null as TeamSummaryResponse | null, notifications: 0, email: 0, leads: 0, emailError: false, heard: false, byClient: {} as Record<string, number>, mutedChannels: [] as string[], mutedProjects: [] as string[], mutedProjectUnread: 0 }),
  getters: {
    /** Unread team messages, not counting muted channels. */
    teamTotal: (s) => Math.max(0, (s.summary?.totalUnread ?? 0) - (s.summary?.channels ?? []).filter((c) => s.mutedChannels.includes(c.id)).reduce((n, c) => n + c.unread, 0)),
    /** The Notifications badge: what clients wrote that you have not read. */
    notificationsTotal: (s) => Math.max(0, s.notifications - s.mutedProjectUnread),
    /** The Email badge: unread conversations in the inbox (owner only). */
    emailTotal: (s) => s.email,
    /** True when the mailbox connection has a problem (owner only); the Email menu item shows an error mark. */
    emailProblem: (s) => s.emailError,
    /** The Leads badge in the Email menu: new senders waiting for your decision (owner only). */
    leadsTotal: (s) => s.leads,
    total(): number {
      return this.teamTotal + this.notificationsTotal + this.email;
    },
  },
  actions: {
    async load(owner = false) {
      // Each part keeps its last answer if it fails; the next check tries again.
      await Promise.all([
        owner ? this.checkEmailConnection() : Promise.resolve(),
        owner ? adminApi.mailUnread().then((r) => ((this.email = r.unread), (this.leads = r.leads))).catch(() => undefined) : Promise.resolve(),
        adminApi.teamSummary().then((r) => (this.summary = r)).catch(() => undefined),
        this.loadMutes(),
        adminApi.clientItems().then((r) => {
          this.take(r.unread);
          // Per client: unread messages and unread comments together (the sidebar badge on a favorite).
          const by: Record<string, number> = {};
          for (const i of r.items) if (!i.read) by[i.organizationId] = (by[i.organizationId] ?? 0) + 1;
          this.byClient = by;
        }).catch(() => undefined),
      ]);
    },
    /** My muted channels and projects, and how many unread client items sit in the muted projects. */
    async loadMutes() {
      try {
        const m = await adminApi.mutes();
        this.mutedChannels = m.channels;
        this.mutedProjects = m.projects;
        await this.countMutedProjects();
      } catch {
        /* Keeps the last answer. */
      }
    },
    async countMutedProjects() {
      if (!this.mutedProjects.length) {
        this.mutedProjectUnread = 0;
        return;
      }
      const r = await adminApi.inbox('all');
      this.mutedProjectUnread = r.items.filter((i) => this.mutedProjects.includes(i.projectId)).reduce((n, i) => n + i.unread, 0);
    },
    async setMute(kind: 'channel' | 'project', id: string, muted: boolean) {
      await adminApi.setMute(kind, id, muted);
      const key = kind === 'channel' ? 'mutedChannels' : 'mutedProjects';
      this[key] = muted ? [...this[key].filter((x) => x !== id), id] : this[key].filter((x) => x !== id);
      await this.countMutedProjects().catch(() => undefined);
    },
    /** Asks the API whether the mailbox is connected; any failure shows the error mark. */
    async checkEmailConnection() {
      try {
        await api('/admin/email/connection');
        this.emailError = false;
      } catch {
        this.emailError = true;
      }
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
      this.emailError = false;
      this.heard = false;
      this.byClient = {};
      this.mutedChannels = [];
      this.mutedProjects = [];
      this.mutedProjectUnread = 0;
    },
  },
});
