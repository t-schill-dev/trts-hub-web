import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import BaseProgress from '../ui/BaseProgress.vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseInput from '../ui/BaseInput.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseTextarea from '../ui/BaseTextarea.vue';
import { defineComponent, h, ref } from 'vue';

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

describe('shared form fields', () => {
  it('input and textarea work with v-model; number fields give numbers; url fields show a hint', async () => {
    const text = ref('a'); const num = ref<number | string | undefined>(1);
    const Host = defineComponent({ setup: () => () => h('div', [
      h(BaseInput, { modelValue: text.value, 'onUpdate:modelValue': (v: unknown) => (text.value = v as string), id: 't' }),
      h(BaseInput, { modelValue: num.value, 'onUpdate:modelValue': (v: unknown) => (num.value = v as number), type: 'number', id: 'n' }),
      h(BaseInput, { type: 'url', id: 'u' }),
      h(BaseTextarea, { modelValue: text.value, 'onUpdate:modelValue': (v: unknown) => (text.value = v as string), id: 'a' }),
    ]) });
    const w = mount(Host);
    await w.get('#t').setValue('hello');
    expect(text.value).toBe('hello');
    await w.get('#n').setValue('42');
    expect(num.value).toBe(42);
    expect(w.get('#u').attributes('placeholder')).toBe('https://');
    expect((w.get('#a').element as HTMLTextAreaElement).value).toBe('hello');
  });
  it('select works with v-model (any value type) and one-way with :value and @change', async () => {
    const picked = ref<unknown>(2);
    let changed = '';
    const Host = defineComponent({ setup: () => () => h('div', [
      h(BaseSelect, { modelValue: picked.value, 'onUpdate:modelValue': (v: unknown) => (picked.value = v), id: 'm' }, () => [h('option', { value: 1 }, 'one'), h('option', { value: 2 }, 'two')]),
      h(BaseSelect, { value: 'b', id: 'o', onChange: (e: Event) => (changed = (e.target as HTMLSelectElement).value) }, () => [h('option', { value: 'a' }, 'a'), h('option', { value: 'b' }, 'b')]),
    ]) });
    const w = mount(Host);
    expect((w.get('#m').element as HTMLSelectElement).value).toBe('2');
    await w.get('#m').setValue('1');
    expect(picked.value).toBe(1);
    expect((w.get('#o').element as HTMLSelectElement).value).toBe('b');
    await w.get('#o').setValue('a');
    expect(changed).toBe('a');
  });
});

// Guard: every button goes through the shared component, so the whole app stays uniform.
const sources = import.meta.glob('../**/*.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
describe('shared UI guard', () => {
  it('no component uses a raw text input, textarea or select outside src/ui (checkboxes, radios and file pickers stay native)', () => {
    const raw = /<textarea[\s>]|<select[\s>]|<input(?![^>]*type="(?:checkbox|radio|file|hidden)")[\s/]/;
    const offenders = Object.entries(sources).filter(([file, text]) => !file.startsWith('../ui/') && raw.test(text)).map(([file]) => file);
    expect(offenders).toEqual([]);
  });
  it('no component uses a raw <button> outside src/ui', () => {
    const offenders = Object.entries(sources)
      .filter(([file, text]) => !file.startsWith('../ui/') && /<button[\s>]/.test(text))
      .map(([file]) => file);
    expect(offenders).toEqual([]);
  });
});
