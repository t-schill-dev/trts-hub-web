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
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const vueFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? vueFiles(p) : p.endsWith('.vue') ? [p] : [];
  });
describe('shared UI guard', () => {
  it('no component uses a raw <button> outside src/ui', () => {
    const offenders = vueFiles('src').filter((f) => !f.startsWith(join('src', 'ui')) && /<button[\s>]/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
