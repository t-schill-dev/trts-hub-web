import { describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import { useFormCheck } from '../lib/formCheck';

describe('validate on submit', () => {
  it('says what is missing for the right form, focuses the field, and clears when fixed', async () => {
    document.body.innerHTML = '<input id="task-title" />';
    const check = useFormCheck();
    expect(check.need('task', false, 'Type the task first.', 'task-title')).toBe(false);
    expect(check.missingFor('task')).toBe('Type the task first.');
    expect(check.missingFor('note')).toBe('');
    await nextTick();
    expect(document.activeElement?.id).toBe('task-title');
    expect(check.need('task', true, 'Type the task first.')).toBe(true);
    expect(check.missingFor('task')).toBe('');
  });

  it('Cancel forgets the sentence', () => {
    const check = useFormCheck();
    check.need('rename', false, 'Type the client name.');
    check.clear('rename');
    expect(check.missingFor('rename')).toBe('');
  });
});
