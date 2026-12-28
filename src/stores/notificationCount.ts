import { defineStore } from 'pinia';
import { clientApi } from '../lib/clientApi';
import type { notificationRecord } from '../contract';
import type { z } from 'zod';

type Item = z.infer<typeof notificationRecord>;
/** A new message from the owner in the project conversation: shown on Messages, not in Updates. */
export const isMessage = (n: Pick<Item, 'event'>) => n.event === 'comment_message';

/**
 * What this person has not seen yet. New messages count on the Messages item (and are marked seen there);
 * everything else counts on Updates (the bell).
 */
export const useNotificationCount = defineStore('notificationCount', {
  state: () => ({ unread: 0, messages: 0, unreadMessageIds: [] as string[] }),
  actions: {
    take(r: { unread: number; items: Item[] }) {
      const ids = r.items.filter((n) => isMessage(n) && !n.read).map((n) => n.id);
      this.unreadMessageIds = ids;
      this.messages = ids.length;
      this.unread = Math.max(0, r.unread - ids.length);
    },
    async load() {
      try {
        this.take(await clientApi.notifications());
      } catch {
        // A missed refresh keeps the last count.
      }
    },
    /** Opening Messages marks its new messages seen, one by one, and leaves other updates alone. */
    async readMessages() {
      const ids = [...this.unreadMessageIds];
      if (!ids.length) return;
      try {
        let last: { unread: number; items: Item[] } | null = null;
        for (const id of ids) last = await clientApi.readNotifications(id);
        if (last) this.take(last);
      } catch {
        // They show as new again next time.
      }
    },
    clear() {
      this.unread = 0;
      this.messages = 0;
      this.unreadMessageIds = [];
    },
  },
});
