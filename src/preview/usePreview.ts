import { defineStore } from 'pinia';

/** Which staff view the preview shows. Nothing is saved anywhere. */
export const usePreview = defineStore('preview', {
  state: () => ({ role: 'owner' as 'owner' | 'assistant' }),
  getters: { readOnly: (s) => s.role === 'assistant' },
});
