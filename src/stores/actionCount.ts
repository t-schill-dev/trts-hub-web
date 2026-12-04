import { defineStore } from 'pinia';
import { clientApi } from '../lib/clientApi';

/** How many actions the owner has asked this client to do and that are still open (the menu counter). */
export const useActionCount = defineStore('actionCount', {
  state: () => ({ open: 0 }),
  actions: {
    async load() {
      try {
        const list = (await clientApi.actions()).actions;
        this.open = list.filter((a) => a.status === 'open').length;
      } catch {
        // A missed refresh keeps the last count.
      }
    },
    clear() {
      this.open = 0;
    },
  },
});
