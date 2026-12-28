import { describe, expect, it, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { defineComponent, h, ref } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import SectionBar from '../components/SectionBar.vue';

// The owner clicked something lower on a client page and the whole page jumped back up to the section bar.
// Pages pass a fresh items list on every render, so the bar must not react to that, and must never scroll the page.
describe('section bar', () => {
  it('does not scroll the page when the page re-renders after a click', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<p/>' } }] });
    const spy = vi.fn();
    Element.prototype.scrollIntoView = spy;
    const clicks = ref(0);
    const Host = defineComponent({
      setup: () => () =>
        h('div', [
          h(SectionBar, { label: 'Client sections', current: 'overview', items: [{ key: 'overview', label: 'Overview', to: '/' }, { key: 'files', label: `Files ${clicks.value}`, to: '/' }] }),
        ]),
    });
    mount(Host, { global: { plugins: [router] }, attachTo: document.body });
    await flushPromises();
    for (let i = 0; i < 3; i++) {
      clicks.value++;
      await flushPromises();
    }
    expect(spy).not.toHaveBeenCalled();
  });
});
