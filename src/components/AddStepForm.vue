<script setup lang="ts">
import BaseInput from '../ui/BaseInput.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseTextarea from '../ui/BaseTextarea.vue';
import BaseButton from '../ui/BaseButton.vue';
// "Add a step": one onboarding step typed in by hand, added to the end of this project's list. Templates are for
// setting a project up (Add client and Start project); this is for the one extra step along the way.
import { ref } from 'vue';
import { adminApi, explain, FOR_WHOM_LABEL, STEP_TYPE_LABEL } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import type { ForWhom, StepType } from '../contract';

const props = defineProps<{ projectId: string }>();
const emit = defineEmits<{ added: [] }>();

const open = ref(false);
const blank = () => ({ title: '', type: 'acknowledge' as StepType, forWhom: 'client_team' as ForWhom, link: '', dueOn: '', body: '' });
const form = ref(blank());
const busy = ref(false);
const notice = ref<{ ok: boolean; text: string } | null>(null);

async function add() {
  const f = form.value;
  if (!f.title.trim()) {
    notice.value = { ok: false, text: 'Type a title for the step.' };
    return;
  }
  busy.value = true;
  notice.value = null;
  try {
    await adminApi.addStep(props.projectId, {
      title: f.title.trim(),
      type: f.type,
      forWhom: f.forWhom,
      body: f.body.trim(),
      link: f.type === 'external_link' ? f.link.trim() || null : null,
      dueOn: f.dueOn || null,
    });
    notice.value = { ok: true, text: `"${f.title.trim()}" was added at the end of the steps.` };
    form.value = blank();
    open.value = false;
    emit('added');
  } catch (e) {
    notice.value = { ok: false, text: e instanceof ApiError ? explain(e.code, e.field) : explain('unknown') };
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="add-step">
    <BaseButton v-if="!open" type="button" variant="secondary" icon="plus" @click="open = true">Add a step</BaseButton>
    <form v-else class="confirm" novalidate @submit.prevent="add">
      <h3>Add a step</h3>
      <label for="add-step-title">Title</label>
      <BaseInput id="add-step-title" v-model="form.title" maxlength="200" />
      <div class="two-col">
        <div>
          <label for="add-step-type">Kind of step</label>
          <BaseSelect id="add-step-type" v-model="form.type">
            <option v-for="(label, key) in STEP_TYPE_LABEL" :key="key" :value="key">{{ label }}</option>
          </BaseSelect>
        </div>
        <div>
          <label for="add-step-for">Who it is for</label>
          <BaseSelect id="add-step-for" v-model="form.forWhom">
            <option v-for="(label, key) in FOR_WHOM_LABEL" :key="key" :value="key">{{ label }}</option>
          </BaseSelect>
        </div>
        <div v-if="form.type === 'external_link'">
          <label for="add-step-link">Link (https://, optional)</label>
          <BaseInput id="add-step-link" v-model="form.link" type="url" inputmode="url" />
        </div>
        <div>
          <label for="add-step-due">Due date (optional)</label>
          <BaseInput id="add-step-due" v-model="form.dueOn" type="date" />
        </div>
      </div>
      <label for="add-step-body">What the client sees (optional)</label>
      <BaseTextarea id="add-step-body" v-model="form.body" rows="3" maxlength="4000" />
      <div class="row-actions">
        <BaseButton type="submit" :disabled="busy" icon="check">{{ busy ? 'Adding…' : 'Add step' }}</BaseButton>
        <BaseButton type="button" variant="secondary" icon="close" @click="(open = false), (notice = null)">Cancel</BaseButton>
      </div>
    </form>
    <p v-if="notice" :class="notice.ok ? 'ok' : 'problem'" :role="notice.ok ? 'status' : 'alert'">{{ notice.text }}</p>
  </div>
</template>

<style scoped>
.add-step { margin-top: 1rem; }
</style>
