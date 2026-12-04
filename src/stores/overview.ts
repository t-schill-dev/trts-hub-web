import { defineStore } from 'pinia';
import { clientApi, type Overview } from '../lib/clientApi';

/** The client's Home data, shared by the sidebar (organization and project name) and Home. */
export const useOverview = defineStore('overview', {
  state: () => ({
    data: null as Overview | null,
    failed: false,
    /** Set by the staff client preview: the data is the client's real Home data, and nothing reloads it. */
    frozen: false,
  }),
  actions: {
    async load() {
      if (this.frozen) return;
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
      this.frozen = false;
    },
  },
});
