import { defineStore } from 'pinia';
import { clientApi, type Overview } from '../lib/clientApi';

/** The client's Home data, shared by the sidebar (organization and project name) and Home. */
export const useOverview = defineStore('overview', {
  state: () => ({ data: null as Overview | null, failed: false }),
  actions: {
    async load() {
      try {
        this.data = await clientApi.overview();
        this.failed = false;
      } catch {
        this.failed = true;
      }
    },
    clear() {
      this.data = null;
      this.failed = false;
    },
  },
});
