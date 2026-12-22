<script setup lang="ts">
import BaseTextarea from '../ui/BaseTextarea.vue';
import BaseButton from '../ui/BaseButton.vue';
// Expected windows per stage ("early March"), set per project. The client sees them on their stage strip. When
// a window that was already set is changed, the client sees one plain note that it moved. Leave a box empty
// for no window.
import { onMounted, reactive, ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';

const props = defineProps<{ projectId: string }>();
const STAGES = [
  { key: 'onboarding', label: 'Onboarding' },
  { key: 'project', label: 'Project' },
  { key: 'closed', label: 'Wrap-up' },
] as const;
const text = reactive<Record<string, string>>({ onboarding: '', project: '', closed: '' });
const saved = reactive<Record<string, string>>({ onboarding: '', project: '', closed: '' });
const notice = ref<{ ok: boolean; text: string } | null>(null);
const busy = ref(false);

function fill(windows: { phase: string; text: string }[]) {
  for (const s of STAGES) {
    const w = windows.find((x) => x.phase === s.key);
    text[s.key] = saved[s.key] = w?.text ?? '';
  }
}
onMounted(async () => {
  try {
    fill(await adminApi.stageWindows(props.projectId));
  } catch {
    notice.value = { ok: false, text: 'The stage windows could not load. Reload the page to try again.' };
  }
});

async function save() {
  busy.value = true;
  notice.value = null;
  try {
    for (const s of STAGES) {
      if (text[s.key]!.trim() !== saved[s.key]) fill(await adminApi.setStageWindow(props.projectId, s.key, text[s.key]!.trim()));
    }
    notice.value = { ok: true, text: 'Saved. Your client sees these on their Home page.' };
  } catch (e) {
    notice.value = { ok: false, text: e instanceof ApiError ? explain(e.code, e.field) : explain('unknown') };
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <form class="stage-windows" novalidate @submit.prevent="save">
    <h3 :id="`stage-windows-${projectId}`">Expected stage windows</h3>
    <p class="hint">A short, plain window for each stage, such as "early March". If you change one that is already set, your client sees a note that it moved.</p>
    <div v-for="s in STAGES" :key="s.key" class="window-row">
      <label :for="`sw-${s.key}`">{{ s.label }}: expected</label>
      <BaseTextarea :id="`sw-${s.key}`" v-model="text[s.key]" rows="2" maxlength="80" placeholder="For example: early March" />
    </div>
    <p v-if="notice" :class="notice.ok ? 'ok' : 'problem'" role="status">{{ notice.text }}</p>
    <BaseButton type="submit" icon="check" :disabled="busy">Save windows</BaseButton>
  </form>
</template>

<style scoped>
/* Label: field, small rows. The field is a short free-text box, not the whole width. */
.window-row { display: grid; grid-template-columns: 11rem minmax(0, 22rem); gap: .5rem 1rem; align-items: start; margin-top: .5rem; }
.window-row label { margin: .5rem 0 0; }
.window-row :deep(textarea) { min-height: 0; resize: vertical; }
@media (max-width: 47.99rem) { .window-row { grid-template-columns: minmax(0, 1fr); } .window-row label { margin-top: 0; } }
</style>
