import { nextTick, ref } from 'vue';

/**
 * Validate on submit (DESIGN.md: Inputs, Error). Buttons stay enabled; when a
 * required value is missing, the form says so in a plain sentence next to it
 * and focus moves to the field. The typed values are kept.
 *
 * One instance per component; `form` names which form the sentence belongs
 * to, so a page with several forms shows it in the right place.
 */
export function useFormCheck() {
  const missing = ref<{ form: string; text: string } | null>(null);

  /** True when `ok`. Otherwise shows `message` for `form`, focuses `fieldId` and returns false. */
  function need(form: string, ok: boolean, message: string, fieldId?: string): boolean {
    if (ok) {
      if (missing.value?.form === form) missing.value = null;
      return true;
    }
    missing.value = { form, text: message };
    if (fieldId) void nextTick(() => document.getElementById(fieldId)?.focus());
    return false;
  }

  /** The sentence for `form`, or '' when nothing is missing there. */
  const missingFor = (form: string) => (missing.value?.form === form ? missing.value.text : '');

  /** Forget the sentence for `form` (for example on Cancel). */
  const clear = (form: string) => {
    if (missing.value?.form === form) missing.value = null;
  };

  return { need, missingFor, clear };
}
