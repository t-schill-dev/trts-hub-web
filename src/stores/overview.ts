import { defineStore } from 'pinia';
import { clientApi, type Overview } from '../lib/clientApi';
import { needsSupport, noteFailure } from '../lib/problems';

/** The client's Home data, shared by the sidebar (organization and project name) and Home. */
export const useOverview = defineStore('overview', {
  state: () => ({
    data: null as Overview | null,
    failed: false,
    /** The failure is on our side, so Home shows the support note. */
    failedHelp: false,
    /** Set by the staff client preview: the data is the client's real Home data, and nothing reloads it. */
    frozen: false,
  }),
  actions: {
    async load() {
      if (this.frozen) return;
      try {
        this.data = await clientApi.overview();
        this.failed = false;
        this.failedHelp = false;
      } catch (e) {
        this.failed = true;
        this.failedHelp = needsSupport(e);
        if (this.failedHelp) noteFailure(e);
      }
    },
    clear() {
      this.data = null;
      this.failed = false;
      this.failedHelp = false;
      this.frozen = false;
    },
  },
});
