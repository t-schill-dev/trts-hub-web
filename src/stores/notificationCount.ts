import { defineStore } from 'pinia';
import { clientApi } from '../lib/clientApi';

/** How many updates this person has not read yet (the bell badge in the menu). */
export const useNotificationCount = defineStore('notificationCount', {
  state: () => ({ unread: 0 }),
  actions: {
    async load() {
      try {
        this.unread = (await clientApi.notifications()).unread;
      } catch {
        // A missed refresh keeps the last count.
      }
    },
    clear() {
      this.unread = 0;
    },
  },
});
