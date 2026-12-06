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
  it('button maps variants to the existing styles and defaults to type button', () => {
    const w = mount(BaseButton, { props: { variant: 'danger', size: 'compact' }, slots: { default: 'Delete' } });
    expect(w.attributes('type')).toBe('button');
    expect(w.classes()).toEqual(expect.arrayContaining(['danger', 'compact']));
    expect(mount(BaseButton, { slots: { default: 'Save' } }).classes()).toEqual([]);
  });
});
