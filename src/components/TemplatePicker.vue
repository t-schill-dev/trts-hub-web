<script setup lang="ts">
import BaseInput from '../ui/BaseInput.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseButton from '../ui/BaseButton.vue';
// "Add steps from a template": one template per service. The steps are copied, never linked, and each due
// window becomes a real date counted from the kickoff date.
//   - On a client page (projectId given): Add steps copies them into that project now.
//   - In the Add client and Start project forms (no projectId): Add steps puts the copies in the list below,
//     where they can still be edited, and the kickoff date goes with the form (v-model:kickoff).
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain, type StepItem } from '../lib/adminApi';
import { ApiError } from '../lib/api';

const props = defineProps<{ idPrefix: string; projectId?: string }>();
const kickoff = defineModel<string>('kickoff', { default: '' });
const emit = defineEmits<{ add: [items: StepItem[]]; applied: [] }>();

const templates = ref<{ id: string; service: string; stepCount: number }[]>([]);
const onboardingTemplates = ref<{ id: string; service: string; stepCount: number }[]>([]);
const chosen = ref('');
const notice = ref<{ ok: boolean; text: string } | null>(null);
const busy = ref(false);

const today = () => new Date().toLocaleDateString('en-CA');
onMounted(async () => {
  if (!kickoff.value) kickoff.value = today();
  try {
    onboardingTemplates.value = await adminApi.templates('onboarding').catch(() => []);
    templates.value = await adminApi.templates('project');
  } catch {
    templates.value = [];
    onboardingTemplates.value = [];
  }
});
const picked = computed(() => [...onboardingTemplates.value, ...templates.value].find((t) => t.id === chosen.value));

async function add() {
  if (!picked.value) {
    notice.value = { ok: false, text: 'Choose a template first.' };
    return;
  }
  busy.value = true;
  notice.value = null;
  try {
    if (props.projectId) {
      const r = await adminApi.applyTemplate(props.projectId, picked.value.id, kickoff.value || undefined);
      notice.value = { ok: true, text: `Added ${r.added} steps from "${picked.value.service}", counted from ${r.kickoffDate}.` };
      emit('applied');
    } else {
      const t = await adminApi.template(picked.value.id);
      emit('add', t.items.map((i) => ({ ...i })));
      notice.value = { ok: true, text: `Added ${t.items.length} steps from "${picked.value.service}" to the list below. Change them there if you like.` };
    }
  } catch (e) {
    notice.value = { ok: false, text: e instanceof ApiError ? explain(e.code, e.field) : explain('unknown') };
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <fieldset v-if="templates.length || onboardingTemplates.length" class="template-picker">
    <legend>Add steps from a template</legend>
    <p class="hint">Onboarding templates and one step list for each service. Due dates are counted from the kickoff date.</p>
    <div class="two-col">
      <div>
        <label :for="`${idPrefix}-template`">Template</label>
        <BaseSelect :id="`${idPrefix}-template`" v-model="chosen">
          <option value="" disabled>Choose a template</option>
          <optgroup v-if="onboardingTemplates.length" label="Onboarding">
            <option v-for="t in onboardingTemplates" :key="t.id" :value="t.id">{{ t.service }} ({{ t.stepCount }} steps)</option>
          </optgroup>
          <optgroup v-if="templates.length" label="Project">
            <option v-for="t in templates" :key="t.id" :value="t.id">{{ t.service }} ({{ t.stepCount }} steps)</option>
          </optgroup>
        </BaseSelect>
      </div>
      <div>
        <label :for="`${idPrefix}-kickoff`">Kickoff date</label>
        <BaseInput :id="`${idPrefix}-kickoff`" v-model="kickoff" type="date" />
      </div>
    </div>
    <BaseButton type="button" variant="secondary" icon="plus" :disabled="busy" @click="add">{{ busy ? 'Adding…' : 'Add steps' }}</BaseButton>
    <p v-if="notice" :class="notice.ok ? 'ok' : 'problem'" role="status">{{ notice.text }}</p>
  </fieldset>
</template>

<style scoped>
.template-picker { margin: 0 0 1rem; }
</style>
