import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import BaseProgress from '../ui/BaseProgress.vue';
import BaseButton from '../ui/BaseButton.vue';

describe('shared UI components', () => {
  it('progress bar exposes its value and label to assistive technology', () => {
    const w = mount(BaseProgress, { props: { value: 0.4, label: 'Upload progress' } });
    const bar = w.get('[role="progressbar"]');
    expect(bar.attributes('aria-label')).toBe('Upload progress');
    expect(bar.attributes('aria-valuenow')).toBe('40');
  });
  it('a parent can focus the button through its ref', () => {
    const w = mount(BaseButton, { attachTo: document.body, slots: { default: 'Add' } });
    (w.vm as unknown as { focus: () => void }).focus();
    expect(document.activeElement).toBe(w.element);
    w.unmount();
  });
  it('button maps variants to the existing styles and passes type, class and disabled through', () => {
    const w = mount(BaseButton, { props: { variant: 'danger' }, attrs: { type: 'button', class: 'compact', disabled: true }, slots: { default: 'Delete' } });
    expect(w.element.tagName).toBe('BUTTON');
    expect(w.attributes('type')).toBe('button');
    expect(w.attributes('disabled')).toBeDefined();
    expect(w.classes()).toEqual(expect.arrayContaining(['danger', 'compact']));
    expect(mount(BaseButton, { slots: { default: 'Save' } }).classes()).toEqual([]);
  });
});

// Guard: every button goes through the shared component, so the whole app stays uniform.
const sources = import.meta.glob('../**/*.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
describe('shared UI guard', () => {
  it('no component uses a raw <button> outside src/ui', () => {
    const offenders = Object.entries(sources)
      .filter(([file, text]) => !file.startsWith('../ui/') && /<button[\s>]/.test(text))
      .map(([file]) => file);
    expect(offenders).toEqual([]);
  });
});
